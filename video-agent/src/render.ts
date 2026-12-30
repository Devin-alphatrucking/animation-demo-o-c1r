/** FFmpeg: one moving-picture clip per scene, then joined with captions, logo and music. */
import { execFile } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
export const WIDTH = 1080;
export const HEIGHT = 1920;
const FPS = 30;

export function findFfmpeg(): string {
  const candidates = [process.env.FFMPEG_PATH, "ffmpeg"];
  // A fresh winget install is not on PATH until the terminal is reopened.
  const packages = path.join(process.env.LOCALAPPDATA ?? "", "Microsoft", "WinGet", "Packages");
  if (existsSync(packages)) {
    for (const dir of readdirSync(packages).filter((d) => d.startsWith("Gyan.FFmpeg"))) {
      for (const build of readdirSync(path.join(packages, dir))) {
        const exe = path.join(packages, dir, build, "bin", "ffmpeg.exe");
        if (existsSync(exe)) candidates.splice(1, 0, exe);
      }
    }
  }
  return candidates.find((c) => c && (c === "ffmpeg" || existsSync(c)))!;
}

async function ffmpeg(args: string[], cwd: string): Promise<string> {
  try {
    const { stderr } = await run(findFfmpeg(), ["-hide_banner", "-y", ...args], { cwd, maxBuffer: 32 * 1024 * 1024 });
    return stderr;
  } catch (error) {
    const e = error as { code?: string; stderr?: string; message: string };
    if (e.code === "ENOENT") throw new Error("FFmpeg not found. Install it or set FFMPEG_PATH in .env");
    throw new Error(`FFmpeg failed: ${(e.stderr ?? e.message).slice(-1500)}`);
  }
}

export async function duration(file: string, cwd: string): Promise<number> {
  const log = await ffmpeg(["-i", file, "-f", "null", "-"], cwd);
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(log);
  if (!m) throw new Error(`Cannot read the length of ${file}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

export type Visual = { kind: "card"; colour: string } | { kind: "image" | "video"; file: string };

/** Writes one scene of exactly `seconds`. A null voice gives silence (drafts). */
export async function renderScene(
  visual: Visual,
  voice: string | null,
  seconds: number,
  index: number,
  out: string,
  cwd: string,
): Promise<void> {
  const frames = Math.round(seconds * FPS);
  const cover = (w: number, h: number) => `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`;
  // Alternate slow zoom in and out. Zooming on a 2x canvas avoids visible jitter.
  const zoom = index % 2 === 0 ? `1+0.10*on/${frames}` : `1.10-0.10*on/${frames}`;

  const input =
    visual.kind === "card"
      ? ["-f", "lavfi", "-i", `color=c=${visual.colour}:s=${WIDTH}x${HEIGHT}:r=${FPS}`]
      : visual.kind === "video"
        ? ["-stream_loop", "-1", "-i", visual.file]
        : ["-i", visual.file];
  const filter =
    visual.kind === "image"
      ? `${cover(WIDTH * 2, HEIGHT * 2)},zoompan=z='${zoom}':d=${frames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=${WIDTH}x${HEIGHT}:fps=${FPS}`
      : `${cover(WIDTH, HEIGHT)},fps=${FPS}`;
  const audio = voice ? ["-i", voice] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"];

  await ffmpeg(
    [
      ...input,
      ...audio,
      "-map", "0:v", "-map", "1:a",
      "-vf", `${filter},setsar=1,format=yuv420p`,
      "-af", "aresample=48000,apad",
      "-t", seconds.toFixed(3),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
      "-c:a", "aac", "-b:a", "192k", "-ac", "2",
      out,
    ],
    cwd,
  );
}

/** Joins the scenes. Runs inside `cwd` so the subtitle path needs no Windows escaping. */
export async function assemble(
  clips: string[],
  subtitles: string,
  logo: string | null,
  music: string | null,
  out: string,
  cwd: string,
): Promise<void> {
  writeFileSync(path.join(cwd, "clips.txt"), clips.map((c) => `file '${c}'`).join("\n"));
  const inputs = ["-f", "concat", "-safe", "0", "-i", "clips.txt"];
  const graph: string[] = [`[0:v]ass=${subtitles}[sub]`];
  let video = "[sub]";
  let audio = "0:a";
  let next = 1;

  if (logo) {
    inputs.push("-i", logo);
    graph.push(`[${next}:v]scale=180:-1[logo]`, `${video}[logo]overlay=W-w-48:200[withlogo]`);
    video = "[withlogo]";
    next++;
  }
  if (music) {
    inputs.push("-stream_loop", "-1", "-i", music);
    graph.push(`[${next}:a]volume=0.12[bg]`, `[0:a][bg]amix=inputs=2:duration=first:normalize=0[mix]`);
    audio = "[mix]";
  }

  await ffmpeg(
    [
      ...inputs,
      "-filter_complex", graph.join(";"),
      "-map", video, "-map", audio,
      "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "192k",
      "-movflags", "+faststart",
      out,
    ],
    cwd,
  );
}
