import { parsePhoneNumberFromString } from "libphonenumber-js";

/** Normalize an Indian phone number to E.164 (+91...). Returns null if it is not a valid number. */
export function normalizePhone(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/[^\d+]/g, "");
  if (cleaned.replace(/\D/g, "").length < 6) return null;
  const p = parsePhoneNumberFromString(raw, "IN") ?? parsePhoneNumberFromString(cleaned, "IN");
  if (!p || !p.isValid()) return null;
  return p.number;
}

/** Split a field that may hold several numbers ("98250 12345, 079-2685 1234 / 99090...") and normalize each. */
export function extractPhones(...raws: (string | null | undefined)[]): string[] {
  const out = new Set<string>();
  for (const raw of raws) {
    if (!raw) continue;
    for (const part of raw.split(/[,;/|\n]+|\s{2,}/)) {
      const n = normalizePhone(part.trim());
      if (n) out.add(n);
    }
  }
  return [...out];
}

/** Indian mobile numbers (+91 6-9xxxxxxxxx) — candidates for WhatsApp only when a source says so. */
export function isIndianMobile(e164: string): boolean {
  return /^\+91[6-9]\d{9}$/.test(e164);
}

export function formatPhone(e164?: string | null): string {
  if (!e164) return "";
  const p = parsePhoneNumberFromString(e164);
  return p ? p.formatInternational() : e164;
}

const LEGAL_SUFFIXES = [
  "private limited", "pvt ltd", "pvt. ltd.", "pvt. ltd", "pvt", "ltd", "limited", "llp", "inc",
  "co", "company", "corporation", "corp",
];
const FILLER = new Set(["the", "and", "&", "of", "in", "at", "ahmedabad", "gujarat", "india", "m/s", "ms"]);

/** Lower-case, strip punctuation, legal suffixes and city names, collapse whitespace. */
export function normalizeName(name: string): string {
  let n = ` ${name.toLowerCase()} `;
  n = n.replace(/\(.*?\)/g, " ");
  for (const s of LEGAL_SUFFIXES) n = n.replace(new RegExp(`\\s${s.replace(/\./g, "\\.")}(?=\\s)`, "g"), " ");
  n = n.replace(/r\.\s?o\.?/g, "ro").replace(/[^a-z0-9\s]/g, " ");
  return n
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w))
    .join(" ")
    .trim();
}

export function normalizeAddress(addr?: string | null): string {
  if (!addr) return "";
  return addr
    .toLowerCase()
    .replace(/\b(ahmedabad|gujarat|india)\b/g, " ")
    .replace(/\b\d{6}\b/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Domains that are not a business's own site and must never be used for matching. */
const SHARED_DOMAINS = [
  "justdial.com", "facebook.com", "instagram.com", "indiamart.com", "tradeindia.com", "google.com",
  "goo.gl", "business.site", "wa.me", "whatsapp.com", "linktr.ee", "youtube.com", "twitter.com",
  "x.com", "linkedin.com", "sulekha.com", "exportersindia.com", "blogspot.com", "wixsite.com",
  "sites.google.com", "amazon.in", "flipkart.com",
];

export function websiteDomain(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (!host.includes(".")) return null;
    return host;
  } catch {
    return null;
  }
}

export function isSharedDomain(domain?: string | null): boolean {
  if (!domain) return true;
  return SHARED_DOMAINS.some((d) => domain === d || domain.endsWith(`.${d}`));
}

export function cleanWebsite(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withProto).toString();
  } catch {
    return null;
  }
}

export function parseJsonArray(s?: string | null): string[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}
