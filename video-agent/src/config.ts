import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export type Brand = {
  name: string;
  contactLine: string;
  phone: string;
  instagram: string;
  logo: string;
  music: string;
  font: string;
  accentColor: string;
  voice: { model: string; speaker: string; pace: number };
  elevenLabs: { voiceId: string; model: string };
  imageModel: string;
  imageStyle: string;
  character: string;
};

export function loadEnv(): void {
  const file = path.join(ROOT, ".env");
  if (existsSync(file)) process.loadEnvFile(file);
}

export function loadBrand(): Brand {
  return JSON.parse(readFileSync(path.join(ROOT, "brand.json"), "utf8")) as Brand;
}
