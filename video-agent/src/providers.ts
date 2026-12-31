/** Paid services: ElevenLabs or Sarvam for voice, Gemini for pictures. Results are cached so a re-run costs nothing. */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ROOT, type Brand } from "./config.ts";

const CACHE = path.join(ROOT, "output", ".cache");

function cachePath(ext: string, ...parts: string[]): string {
  mkdirSync(CACHE, { recursive: true });
  const hash = createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 24);
  return path.join(CACHE, `${hash}.${ext}`);
}

async function postJson(url: string, headers: Record<string, string>, body: unknown): Promise<unknown> {
  return (await post(url, headers, body)).json();
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(120_000),
    });
    if (res.ok) return res;
    const retryable = res.status === 429 || res.status >= 500;
    if (!retryable || attempt === 3) {
      throw new Error(`${new URL(url).host} returned ${res.status}: ${(await res.text()).slice(0, 500)}`);
    }
    await new Promise((r) => setTimeout(r, attempt * 5000));
  }
}

export type VoiceService = { name: "elevenlabs" | "sarvam"; key: string };

/** ElevenLabs when its key is set, otherwise Sarvam. */
export function voiceService(env: Record<string, string | undefined> = process.env): VoiceService | undefined {
  if (env.ELEVENLABS_API_KEY) return { name: "elevenlabs", key: env.ELEVENLABS_API_KEY };
  if (env.SARVAM_API_KEY) return { name: "sarvam", key: env.SARVAM_API_KEY };
  return undefined;
}

type ElevenVoice = { voice_id: string; name: string; category?: string; labels?: { gender?: string } };

/** The voice named in brand.json, or else a female voice that the account already has. */
async function elevenVoice(wanted: string, key: string): Promise<string> {
  if (wanted) return wanted;
  const res = await fetch("https://api.elevenlabs.io/v1/voices", { headers: { "xi-api-key": key }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`ElevenLabs returned ${res.status}: ${(await res.text()).slice(0, 500)}`);
  const { voices = [] } = (await res.json()) as { voices?: ElevenVoice[] };
  // Free accounts cannot use Voice Library voices through the API, so prefer the built-in ones.
  const usable = [...voices].sort((a, b) => Number(b.category === "premade") - Number(a.category === "premade"));
  const voice = usable.find((v) => v.labels?.gender === "female") ?? usable[0];
  if (!voice) throw new Error("No voice in your ElevenLabs account. Set elevenLabs.voiceId in brand.json");
  console.log(`ElevenLabs voice: ${voice.name} (${voice.voice_id})`);
  return voice.voice_id;
}

async function speakEleven(text: string, language: string, brand: Brand, key: string): Promise<string> {
  const { voiceId, model } = brand.elevenLabs;
  const file = cachePath("mp3", "eleven", model, voiceId, language, text);
  if (existsSync(file)) return file;

  const id = await elevenVoice(voiceId, key);
  const res = await post(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(id)}?output_format=mp3_44100_128`,
    { "xi-api-key": key },
    { text, model_id: model, language_code: language.slice(0, 2) },
  );
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

export async function speak(text: string, language: string, brand: Brand, service: VoiceService): Promise<string> {
  if (service.name === "elevenlabs") return speakEleven(text, language, brand, service.key);
  const { key } = service;
  const { model, speaker, pace } = brand.voice;
  const file = cachePath("wav", "voice", model, speaker, String(pace), language, text);
  if (existsSync(file)) return file;

  const data = (await postJson(
    "https://api.sarvam.ai/text-to-speech",
    { "api-subscription-key": key },
    { text, language_code: language, model, speaker, pace, speech_sample_rate: 24000 },
  )) as { audios?: string[] };
  if (!data.audios?.[0]) throw new Error("Sarvam returned no audio");
  writeFileSync(file, Buffer.from(data.audios[0], "base64"));
  return file;
}

type Interaction = { steps?: { type: string; content?: { type: string; data?: string }[] }[] };

export async function picture(prompt: string, brand: Brand, key: string): Promise<string> {
  const file = cachePath("img", "image", brand.imageModel, prompt);
  if (existsSync(file)) return file;

  const data = (await postJson(
    "https://generativelanguage.googleapis.com/v1beta/interactions",
    { "x-goog-api-key": key, "Api-Revision": "2026-05-20" },
    {
      model: brand.imageModel,
      input: [{ type: "text", text: prompt }],
      response_format: { type: "image", aspect_ratio: "9:16", image_size: "1K" },
    },
  )) as Interaction;
  const image = data.steps
    ?.filter((s) => s.type === "model_output")
    .flatMap((s) => s.content ?? [])
    .find((c) => c.type === "image" && c.data);
  if (!image?.data) throw new Error("Gemini returned no image (the prompt may have been blocked)");
  writeFileSync(file, Buffer.from(image.data, "base64"));
  return file;
}
