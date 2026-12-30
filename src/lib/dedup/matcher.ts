import { addressSimilarity, distanceMeters, nameSimilarity } from "./similarity";

export interface MatchSubject {
  name: string;
  phones: string[];
  domain: string | null; // own website domain (shared domains already removed)
  googlePlaceId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  area?: string | null;
  address?: string | null;
}

export interface MatchDecision {
  action: "merge" | "flag" | "none";
  score: number;
  reason: string;
}

export const THRESHOLDS = {
  phoneOrDomainName: 0.3,
  strongName: 0.85,
  flagName: 0.7,
  nearMeters: 150,
  address: 0.6,
};

/** Decide whether an incoming record is the same business as an existing one. */
export function decide(a: MatchSubject, b: MatchSubject): MatchDecision {
  if (a.googlePlaceId && b.googlePlaceId) {
    return a.googlePlaceId === b.googlePlaceId
      ? { action: "merge", score: 1, reason: "same Google Place ID" }
      : // Two different Google places are different listings; at most a review flag.
        decideSoft(a, b, true);
  }
  return decideSoft(a, b, false);
}

function decideSoft(a: MatchSubject, b: MatchSubject, bothGoogle: boolean): MatchDecision {
  const ns = nameSimilarity(a.name, b.name);
  const sharedPhone = a.phones.find((p) => b.phones.includes(p));
  const sameDomain = !!a.domain && a.domain === b.domain;
  const dist =
    a.latitude != null && a.longitude != null && b.latitude != null && b.longitude != null
      ? distanceMeters(a.latitude, a.longitude, b.latitude, b.longitude)
      : null;
  const sameArea = !!a.area && a.area === b.area;
  const addr = addressSimilarity(a.address, b.address);
  const near = (dist != null && dist <= THRESHOLDS.nearMeters) || addr >= THRESHOLDS.address;
  const r2 = (n: number) => Math.round(n * 100) / 100;

  const cap = (d: MatchDecision): MatchDecision => (bothGoogle && d.action === "merge" ? { ...d, action: "flag" } : d);

  if (sharedPhone) {
    if (ns >= THRESHOLDS.phoneOrDomainName)
      return cap({ action: "merge", score: r2(0.9 + ns / 10), reason: `shared phone ${sharedPhone}, name ${r2(ns)}` });
    return { action: "flag", score: r2(0.6 + ns / 10), reason: `shared phone ${sharedPhone} but names differ (${r2(ns)})` };
  }
  if (sameDomain) {
    if (ns >= THRESHOLDS.phoneOrDomainName)
      return cap({ action: "merge", score: r2(0.88 + ns / 10), reason: `same website ${a.domain}, name ${r2(ns)}` });
    return { action: "flag", score: r2(0.55 + ns / 10), reason: `same website ${a.domain} but names differ (${r2(ns)})` };
  }
  if (ns >= THRESHOLDS.strongName && (sameArea || near)) {
    const why = [sameArea && `same area ${a.area}`, dist != null && dist <= THRESHOLDS.nearMeters && `${Math.round(dist)} m apart`, addr >= THRESHOLDS.address && `address ${r2(addr)}`]
      .filter(Boolean)
      .join(", ");
    return cap({ action: "merge", score: r2(ns), reason: `name ${r2(ns)}, ${why}` });
  }
  if (ns >= THRESHOLDS.flagName && (sameArea || near || (dist != null && dist < 1000)))
    return { action: "flag", score: r2(ns * 0.8), reason: `similar name (${r2(ns)}) nearby` };
  return { action: "none", score: r2(ns * 0.5), reason: "" };
}

/** Pick the best decision among candidates: any merge beats a flag; higher score wins. */
export function best(decisions: { id: string; d: MatchDecision }[]) {
  const rank = { merge: 2, flag: 1, none: 0 } as const;
  return decisions
    .filter((x) => x.d.action !== "none")
    .sort((x, y) => rank[y.d.action] - rank[x.d.action] || y.d.score - x.d.score);
}
