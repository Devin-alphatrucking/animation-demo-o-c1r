/**
 * Animated renderer: `node studio/render.ts bopal-water` (a file in studio/stories) writes posts/<folder>/
 * Headless Edge draws each frame from scene.js; FFmpeg encodes them with voice, music and sound effects.
 * `--stills 2,7,13` writes single frames for checking instead.
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { loadBrand, loadEnv, ROOT } from "../src/config.ts";
import { speak, voiceService } from "../src/providers.ts";
import { findFfmpeg } from "../src/render.ts";
import { checkClaims, type Script } from "../src/script.ts";

const FPS = 30;
const RATE = 48000;
const EDGE = [
  process.env.EDGE_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].find((p) => p && existsSync(p))!;

type Beat = { scene: string; bubble?: string; data?: unknown; say: string; caption: string[]; seconds: number };
type Story = { title: string; caption: string; hashtags: string[]; beats: Beat[] };

/* ---------- audio ---------- */

function readVoice(file: string): Float32Array {
  const pcm = execFileSync(findFfmpeg(), ["-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(RATE), "-"], { maxBuffer: 64e6 });
  return new Float32Array(pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength));
}

/** Mouth opening per video frame, from how loud the voice is. */
function mouthFrom(samples: Float32Array): number[] {
  const step = RATE / FPS;
  const loud = Array.from({ length: Math.ceil(samples.length / step) }, (_, i) => {
    const part = samples.subarray(i * step, (i + 1) * step);
    return Math.sqrt(part.reduce((n, v) => n + v * v, 0) / part.length);
  });
  const peak = Math.max(...loud, 1e-6);
  return loud.map((v) => Math.min(1, (v / peak) * 1.5));
}

/** Original music and effects made from sine waves, so there is nothing to license. */
function soundtrack(starts: number[], total: number, voices: { at: number; samples: Float32Array }[]): Buffer {
  const mix = new Float32Array(Math.ceil(total * RATE));
  const tone = (at: number, length: number, gain: number, freq: (k: number) => number, envelope: (k: number) => number) => {
    let phase = 0;
    const from = Math.floor(at * RATE), count = Math.floor(length * RATE);
    for (let i = 0; i < count && from + i < mix.length; i++) {
      const k = i / count;
      phase += (2 * Math.PI * freq(k)) / RATE;
      mix[from + i] += Math.sin(phase) * envelope(k) * gain;
    }
  };
  const pluck = (k: number) => Math.min(1, k * 60) * Math.pow(1 - k, 3);
  const swell = (k: number) => Math.sin(Math.PI * k);
  const bed = voices.length ? 0.45 : 1;

  // Soft pad chords and a light arpeggio: C, Am, F, G.
  const chords = [[261.6, 329.6, 392.0], [220.0, 261.6, 329.6], [174.6, 220.0, 261.6], [196.0, 246.9, 293.7]];
  for (let at = 0, n = 0; at < total; at += 2.4, n++) {
    const chord = chords[n % chords.length];
    for (const f of chord) tone(at, 2.6, 0.03 * bed, () => f, swell);
    tone(at, 2.4, 0.05 * bed, () => chord[0] / 2, swell);
    for (let i = 0; i < 8; i++) tone(at + i * 0.3, 0.5, 0.05 * bed, () => chord[[0, 1, 2, 1][i % 4]] * 2, pluck);
  }
  // Water "plink" at each scene change, then two small pops as things appear.
  for (const at of starts) {
    tone(at + 0.05, 0.22, 0.24, (k) => 500 + 1100 * k * k, pluck);
    tone(at + 0.35, 0.12, 0.1, (k) => 320 + 500 * k, pluck);
    tone(at + 0.62, 0.12, 0.08, (k) => 420 + 600 * k, pluck);
  }
  for (const v of voices) {
    const from = Math.floor(v.at * RATE);
    for (let i = 0; i < v.samples.length && from + i < mix.length; i++) mix[from + i] += v.samples[i];
  }
  const fade = RATE * 0.6;
  for (let i = 0; i < fade; i++) mix[mix.length - 1 - i] *= i / fade;

  const pcm = Buffer.alloc(mix.length * 2);
  for (let i = 0; i < mix.length; i++) pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[i])) * 32767), i * 2);
  return pcm;
}

/* ---------- browser ---------- */

async function openBrowser(profile: string) {
  // A plain local page: the built-in blank tab refuses innerHTML.
  mkdirSync(profile, { recursive: true });
  const blank = path.join(profile, "blank.html");
  writeFileSync(blank, "<!doctype html><meta charset=utf-8><body></body>");
  const child = spawn(EDGE, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio", "--no-first-run",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, pathToFileURL(blank).href], { stdio: "ignore" });
  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; !existsSync(portFile); i++) {
    if (i > 200) throw new Error("Edge did not start");
    await new Promise((r) => setTimeout(r, 100));
  }
  await new Promise((r) => setTimeout(r, 300));
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  const targets = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as { type: string; url: string; webSocketDebuggerUrl: string }[];
  const socket = new WebSocket(targets.find((t) => t.type === "page" && t.url.endsWith("blank.html"))!.webSocketDebuggerUrl);
  await once(socket, "open");

  let nextId = 0;
  const waiting = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  socket.addEventListener("message", (event) => {
    const msg = JSON.parse(String(event.data));
    const call = waiting.get(msg.id);
    if (!call) return;
    waiting.delete(msg.id);
    if (msg.error) call.reject(new Error(msg.error.message));
    else call.resolve(msg.result);
  });
  const send = (method: string, params: object = {}) =>
    new Promise<any>((resolve, reject) => {
      waiting.set(++nextId, { resolve, reject });
      socket.send(JSON.stringify({ id: nextId, method, params }));
    });
  const run = async (expression: string) => {
    const res = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? "Scene script failed");
  };
  await send("Emulation.setDeviceMetricsOverride", { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
  return { send, run, close: () => { socket.close(); child.kill(); } };
}

/* ---------- main ---------- */

async function main(): Promise<void> {
  loadEnv();
  const name = process.argv[2] ?? "01-bopal-water";
  const stillsAt = process.argv[process.argv.indexOf("--stills") + 1];
  const stills = process.argv.includes("--stills") ? stillsAt.split(",").map(Number) : null;
  const brand = loadBrand();
  const story = JSON.parse(readFileSync(path.join(ROOT, "studio", "stories", `${name}.json`), "utf8")) as Story;
  const beats = story.beats;
  const claims = checkClaims({ ...story, scenes: beats.map((b) => ({ say: b.say, show: `${b.caption.join(" ")} ${JSON.stringify(b.data ?? "")}` })) } as unknown as Script);
  if (claims.length) throw new Error(`Blocked by claim rules:\n  ${claims.join("\n  ")}`);

  const service = voiceService();
  let voiceProblem = service ? "" : "ELEVENLABS_API_KEY and SARVAM_API_KEY are both empty";
  const voices: (Float32Array | null)[] = [];
  for (const beat of beats) {
    if (voiceProblem) break;
    try {
      voices.push(readVoice(await speak(beat.say, "hi-IN", brand, service!)));
    } catch (error) {
      voiceProblem = (error as Error).message;
    }
  }
  // All lines or none: a half-narrated video is worse than a music-only one.
  if (voiceProblem) voices.length = 0;

  let clock = 0;
  const timeline = beats.map((beat, i) => {
    const samples = voices[i] ?? null;
    const length = samples ? Math.max(3.2, samples.length / RATE + 0.6) : beat.seconds;
    const item = { scene: beat.scene, bubble: beat.bubble, data: beat.data, start: clock, length, caption: beat.caption, mouth: samples ? mouthFrom(samples) : [] };
    clock += length;
    return item;
  });

  const work = path.join(tmpdir(), `ro-studio-${process.pid}`);
  mkdirSync(work, { recursive: true });
  const dir = path.join(ROOT, "posts", name);
  mkdirSync(dir, { recursive: true });
  const browser = await openBrowser(path.join(work, "edge"));
  const header = brand.name === "YOUR BRAND" ? "" : brand.name;

  try {
    for (const file of ["scene.js", "scenes2.js", "scenes3.js", "scenes4.js", "scenes5.js"]) await browser.run(readFileSync(path.join(ROOT, "studio", file), "utf8"));
    await browser.run(`window.CONTACT = ${JSON.stringify({ phone: brand.phone, instagram: brand.instagram })};`);
    await browser.run(`window.TIMELINE = ${JSON.stringify(timeline)}; document.body.style.margin = "0";`);
    const frame = async (time: number) => {
      await browser.run(`drawFrame(${time}, TIMELINE, ${JSON.stringify(header)})`);
      const shot = await browser.send("Page.captureScreenshot", { format: "jpeg", quality: 94 });
      return Buffer.from(shot.data, "base64");
    };

    if (stills) {
      for (const [i, time] of stills.entries()) writeFileSync(path.join(dir, `still-${i + 1}.jpg`), await frame(time));
      console.log(`Stills in ${dir}`);
      return;
    }

    const audio = path.join(work, "audio.pcm");
    writeFileSync(audio, soundtrack(timeline.map((s) => s.start), clock, voices.flatMap((samples, i) => (samples ? [{ at: timeline[i].start + 0.2, samples }] : []))));
    const video = path.join(dir, "video.mp4");
    const encoder = spawn(findFfmpeg(), ["-v", "error", "-y",
      "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
      "-f", "s16le", "-ar", String(RATE), "-ac", "1", "-i", audio,
      "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
      "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", String(RATE), "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-shortest", "-movflags", "+faststart", video],
      { stdio: ["pipe", "ignore", "inherit"] });
    const finished = once(encoder, "close");

    const frames = Math.round(clock * FPS);
    for (let i = 0; i < frames; i++) {
      if (!encoder.stdin.write(await frame(i / FPS))) await once(encoder.stdin, "drain");
    }
    encoder.stdin.end();
    const [code] = await finished;
    if (code !== 0) throw new Error(`FFmpeg stopped with code ${code}`);
    const digits = brand.phone.replace(/\D/g, "");
    writeFileSync(path.join(dir, "caption.txt"), [story.caption, "", "💧 RO Water Purifier Sales & Service • Home & Office",
      `📞 WhatsApp / Call: ${brand.phone}`, `https://wa.me/${digits}`, `📍 ${brand.name} ${brand.instagram}`, "", story.hashtags.join(" "), ""].join("\n"));
    writeFileSync(path.join(dir, "cover.jpg"), await frame(Math.min(2.6, clock - 0.1)));
    console.log(`Video: ${video} (${clock.toFixed(1)} s, ${voices.length ? "with voice" : "music only"})`);
    if (voiceProblem) console.log(`No voice: ${voiceProblem}`);
  } finally {
    browser.close();
    await new Promise((r) => setTimeout(r, 800));
    try { rmSync(work, { recursive: true, force: true }); } catch { /* Edge may still hold its profile */ }
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
