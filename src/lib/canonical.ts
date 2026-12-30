import type { SourceRecord } from "@prisma/client";
import { AREA_BY_NAME, detectArea } from "./config/areas";
import { classify } from "./config/categories";
import { prisma } from "./db";
import { cleanWebsite, isSharedDomain, normalizeName, parseJsonArray, websiteDomain } from "./normalize";

const ORDER: Record<string, number> = { GOOGLE: 0, JUSTDIAL: 1, IMPORT: 2, WEBSITE: 3 };

/** Compute canonical business fields from all of its source records. Pure: no DB access. */
export function computeCanonical(records: SourceRecord[]) {
  // Source precedence first. Within one source (e.g. two Justdial listings of the same shop) the
  // established, more complete listing leads: most reviews, then most filled fields, then most recent.
  const filled = (r: SourceRecord) =>
    [r.address, r.website, r.ownerName, r.whatsapp, r.latitude, r.rating].filter((v) => v != null && v !== "").length +
    parseJsonArray(r.phones).length;
  const recs = [...records].sort(
    (a, b) =>
      (ORDER[a.source] ?? 9) - (ORDER[b.source] ?? 9) ||
      (b.reviewCount ?? -1) - (a.reviewCount ?? -1) ||
      filled(b) - filled(a) ||
      +b.lastSeenAt - +a.lastSeenAt,
  );
  const listing = recs.filter((r) => r.source !== "WEBSITE");
  const google = recs.find((r) => r.source === "GOOGLE");
  const jd = recs.find((r) => r.source === "JUSTDIAL");
  const first = <T>(f: (r: SourceRecord) => T | null | undefined) => {
    for (const r of recs) {
      const v = f(r);
      if (v != null && v !== "") return v;
    }
    return null;
  };

  const name = (listing[0] ?? recs[0]).name;
  const phones: string[] = [];
  for (const r of recs) for (const p of parseJsonArray(r.phones)) if (!phones.includes(p)) phones.push(p);

  const address =
    google?.address ??
    listing
      .map((r) => r.address)
      .filter((a): a is string => !!a)
      .sort((a, b) => b.length - a.length)[0] ??
    null;

  const area = detectArea(address)?.name ?? first((r) => r.area);

  const websites = recs.map((r) => cleanWebsite(r.website)).filter((w): w is string => !!w);
  const website = websites.find((w) => !isSharedDomain(websiteDomain(w))) ?? websites[0] ?? null;
  const domain = websiteDomain(website);

  const categories = new Set<string>();
  const nameCats = classify(name);
  nameCats.forEach((c) => categories.add(c));
  for (const r of recs) {
    if (r.category) categories.add(r.category);
    classify(r.sourceCategory).forEach((c) => categories.add(c));
  }
  const recordCatCounts = new Map<string, number>();
  for (const r of recs) if (r.category) recordCatCounts.set(r.category, (recordCatCounts.get(r.category) ?? 0) + 1);
  const primaryCategory =
    nameCats[0] ?? [...recordCatCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? [...categories][0] ?? null;

  const queriedAreas = [...new Set(recs.map((r) => r.queriedArea).filter((a): a is string => !!a))];
  // A WEBSITE record counts as a source only if the site actually listed contacts.
  const sources = [
    ...new Set(recs.filter((r) => r.source !== "WEBSITE" || r.whatsapp || parseJsonArray(r.phones).length).map((r) => r.source)),
  ];

  return {
    business: {
      name,
      normalizedName: normalizeName(name),
      primaryCategory,
      ownerName: first((r) => r.ownerName),
      primaryPhone: phones[0] ?? null,
      alternatePhones: JSON.stringify(phones.slice(1)),
      whatsapp: first((r) => r.whatsapp),
      address,
      area,
      queriedAreas: JSON.stringify(queriedAreas),
      website,
      websiteDomain: domain && !isSharedDomain(domain) ? domain : null,
      googlePlaceId: google?.externalId ?? null,
      googleMapsUrl: google?.listingUrl ?? null,
      justdialUrl: jd?.listingUrl ?? null,
      googleRating: google?.rating ?? null,
      googleReviewCount: google?.reviewCount ?? null,
      justdialRating: jd?.rating ?? null,
      justdialReviewCount: jd?.reviewCount ?? null,
      latitude: google?.latitude ?? first((r) => r.latitude),
      longitude: google?.longitude ?? first((r) => r.longitude),
      businessStatus: google?.businessStatus ?? null,
      sources: JSON.stringify(sources),
      firstSeenAt: new Date(Math.min(...recs.map((r) => +r.firstSeenAt))),
      lastSeenAt: new Date(Math.max(...recs.map((r) => +r.lastSeenAt))),
    },
    phones,
    categories: [...categories],
  };
}

/** Rebuild a business row (plus its phone and category index rows) from its source records. */
export async function rebuildBusiness(businessId: string) {
  const records = await prisma.sourceRecord.findMany({ where: { businessId } });
  if (!records.length) {
    await prisma.business.delete({ where: { id: businessId } }).catch(() => undefined);
    return null;
  }
  const c = computeCanonical(records);
  // Area names from imports must be known localities to be used.
  if (c.business.area && !AREA_BY_NAME.has(c.business.area.toLowerCase())) c.business.area = null;
  return prisma.$transaction(async (tx) => {
    // Another business may already hold this place id (should only happen mid-merge).
    if (c.business.googlePlaceId) {
      const holder = await tx.business.findUnique({ where: { googlePlaceId: c.business.googlePlaceId } });
      if (holder && holder.id !== businessId) c.business.googlePlaceId = null;
    }
    const b = await tx.business.update({ where: { id: businessId }, data: c.business });
    await tx.businessPhone.deleteMany({ where: { businessId } });
    if (c.phones.length) await tx.businessPhone.createMany({ data: c.phones.map((phone) => ({ businessId, phone })) });
    await tx.businessCategory.deleteMany({ where: { businessId } });
    if (c.categories.length)
      await tx.businessCategory.createMany({ data: c.categories.map((category) => ({ businessId, category })) });
    return b;
  });
}
