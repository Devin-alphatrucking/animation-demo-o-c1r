import { existsSync } from "node:fs";

// Load .env for CLI runs (Next.js loads it itself for the dashboard).
if (existsSync(".env")) process.loadEnvFile(".env");
process.env.JOB_LOG_STDOUT ??= "true";

export function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  if (i >= 0) return process.argv[i + 1];
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq?.split("=").slice(1).join("=");
}
export const flag = (name: string) => process.argv.includes(`--${name}`);
export const list = (v?: string) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);
