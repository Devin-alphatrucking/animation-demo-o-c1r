import robotsParser from "robots-parser";
import { BlockedError, RetryableError } from "./types";

const UA = () => process.env.CRAWLER_USER_AGENT || "AhmedabadROLeadsBot/1.0 (respects robots.txt)";
const robotsCache = new Map<string, Promise<ReturnType<typeof robotsParser> | null>>();
const lastHit = new Map<string, number>();

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function loadRobots(origin: string) {
  if (!robotsCache.has(origin)) {
    robotsCache.set(
      origin,
      (async () => {
        const url = `${origin}/robots.txt`;
        try {
          const res = await fetch(url, { headers: { "User-Agent": UA() }, signal: AbortSignal.timeout(15000) });
          if (res.status === 401 || res.status === 403) {
            // Robots file itself is forbidden: treat the whole site as disallowed.
            return robotsParser(url, "User-agent: *\nDisallow: /");
          }
          if (!res.ok) return robotsParser(url, ""); // 404 etc. → no restrictions stated
          return robotsParser(url, await res.text());
        } catch {
          return null; // unreachable; caller decides
        }
      })(),
    );
  }
  return robotsCache.get(origin)!;
}

export async function isAllowedByRobots(url: string): Promise<boolean> {
  const origin = new URL(url).origin;
  const robots = await loadRobots(origin);
  if (!robots) return false; // could not read robots.txt → be conservative
  return robots.isAllowed(url, UA()) !== false;
}

async function rateLimit(host: string, minDelayMs: number) {
  const last = lastHit.get(host) ?? 0;
  const wait = last + minDelayMs - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
}

/** Phrases of challenge/interstitial pages. A reCAPTCHA widget on a contact form is NOT a block. */
const BLOCK_MARKERS = [
  "are you a robot", "unusual traffic", "access denied", "verify you are human", "request blocked",
  "cf-challenge", "challenge-platform", "captcha-delivery", "please complete the captcha",
  "enter the characters you see",
];

export function looksBlocked(status: number, body: string): boolean {
  if (status === 403 || status === 451) return true;
  const lower = body.toLowerCase();
  const title = lower.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? "";
  if (/captcha|access denied|attention required|just a moment/.test(title)) return true;
  // Challenge pages are short; a full business page that mentions a phrase in passing is not one.
  if (lower.length < 15000) return BLOCK_MARKERS.some((m) => lower.includes(m));
  return BLOCK_MARKERS.slice(0, 5).some((m) => lower.slice(0, 4000).includes(m));
}

/**
 * Fetch a public page politely: robots.txt is honoured, requests to one host are spaced out,
 * the crawler identifies itself, and a CAPTCHA/403 raises BlockedError (never bypassed).
 */
export async function politeFetchHtml(url: string, opts: { minDelayMs?: number } = {}): Promise<string> {
  if (!(await isAllowedByRobots(url))) throw new BlockedError(`robots.txt disallows ${url}`);
  const host = new URL(url).host;
  await rateLimit(host, opts.minDelayMs ?? Number(process.env.REQUEST_DELAY_MS || 1500));
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": UA(), Accept: "text/html,application/xhtml+xml" },
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    throw new RetryableError(`network error for ${url}: ${(e as Error).message}`);
  }
  if (res.status === 429) {
    const ra = Number(res.headers.get("retry-after"));
    throw new RetryableError(`429 from ${host}`, Number.isFinite(ra) ? ra * 1000 : undefined);
  }
  if (res.status >= 500) throw new RetryableError(`${res.status} from ${host}`);
  const body = await res.text();
  if (looksBlocked(res.status, body)) throw new BlockedError(`${host} returned a block/CAPTCHA page (HTTP ${res.status})`);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return body;
}
