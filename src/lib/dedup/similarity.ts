import { AREAS } from "../config/areas";
import { normalizeAddress, normalizeName } from "../normalize";

/** Words too common in this trade to say two names are the same business. */
const GENERIC = new Set([
  "ro", "water", "purifier", "purifiers", "aqua", "filter", "filters", "system", "systems", "service",
  "services", "solution", "solutions", "enterprise", "enterprises", "technology", "technologies", "tech",
  "sales", "care", "point", "centre", "center", "plant", "plants", "industries", "traders", "agency", "agencies",
  "and", "dealer", "dealers", "shop", "store", "pure", "india", "engineering", "engineers",
  // Locality words ("... RO Bopal") say where, not who; location is compared separately.
  ...AREAS.flatMap((a) => a.name.toLowerCase().split(" ")).filter((w) => w.length > 3 && w !== "road"),
  "south", "gidc",
]);

const FUSABLE = new Set(["aqua", "pure", "water", "care", "tech"]);

function bigrams(s: string): string[] {
  const t = s.replace(/\s+/g, " ");
  const out: string[] = [];
  for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
  return out;
}

export function dice(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const A = bigrams(a);
  const B = bigrams(b);
  if (!A.length || !B.length) return 0;
  const counts = new Map<string, number>();
  for (const g of A) counts.set(g, (counts.get(g) ?? 0) + 1);
  let inter = 0;
  for (const g of B) {
    const c = counts.get(g) ?? 0;
    if (c > 0) {
      inter++;
      counts.set(g, c - 1);
    }
  }
  return (2 * inter) / (A.length + B.length);
}

/**
 * Name similarity 0..1. Distinctive words (not "RO", "water", "services"...) carry the score,
 * so "Shree Aqua RO" vs "Shiv Aqua RO" stays low while "Aquafresh RO Bopal" vs "Aqua Fresh RO System" is high.
 */
export function nameSimilarity(a: string, b: string): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  // Brand prefixes that fuse with other words ("Aqua Fresh" = "Aquafresh"): kept for the joined check.
  const loose = (n: string) => n.split(" ").filter((w) => !GENERIC.has(w) || FUSABLE.has(w)).join("");
  if (loose(na) && loose(na) === loose(nb)) return 0.97;
  const da = na.split(" ").filter((w) => !GENERIC.has(w)).join(" ");
  const db = nb.split(" ").filter((w) => !GENERIC.has(w)).join(" ");
  if (!da || !db) return dice(na, nb) * 0.8; // only generic words → weaker evidence
  const joinedA = da.replace(/\s/g, "");
  const joinedB = db.replace(/\s/g, "");
  if (joinedA === joinedB) return 0.97;
  const contains = joinedA.length >= 4 && joinedB.length >= 4 && (joinedA.includes(joinedB) || joinedB.includes(joinedA));
  const ta = new Set(da.split(" "));
  const tb = new Set(db.split(" "));
  const inter = [...ta].filter((w) => tb.has(w)).length;
  const jaccard = inter / new Set([...ta, ...tb]).size;
  const score = Math.max(dice(joinedA, joinedB), jaccard, contains ? 0.85 : 0);
  return Math.min(1, score);
}

export function addressSimilarity(a?: string | null, b?: string | null): number {
  const na = normalizeAddress(a);
  const nb = normalizeAddress(b);
  if (!na || !nb) return 0;
  return dice(na, nb);
}

/** Haversine distance in metres. */
export function distanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
