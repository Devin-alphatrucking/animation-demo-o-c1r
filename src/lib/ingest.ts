import type { Business } from "@prisma/client";
import { detectArea, isInAhmedabadBounds } from "./config/areas";
import { isRelevant, mapCategoryText } from "./config/categories";
import { rebuildBusiness } from "./canonical";
import type { RawBusinessRecord } from "./collectors/types";
import { prisma } from "./db";
import { best, decide, type MatchSubject } from "./dedup/matcher";
import { cleanWebsite, isSharedDomain, normalizeName, websiteDomain } from "./normalize";

export type IngestOutcome = "created" | "merged" | "updated" | "flagged" | "rejected";

export interface IngestContext {
  jobId?: string | null;
  queriedArea?: string | null; // the area searched (not proof of location)
  categoryId?: string | null; // the category searched
  importArea?: string | null; // area column of an import file
  skipRelevance?: boolean;
}

/** Records outside Ahmedabad or not about water purification are not stored. */
export function rejectReason(r: RawBusinessRecord): string | null {
  if (!r.name?.trim()) return "no name";
  if (r.businessStatus === "CLOSED_PERMANENTLY") return "permanently closed";
  const inCity =
    isInAhmedabadBounds(r.latitude, r.longitude) ||
    /ahmedabad|amdavad|bopal|ghuma|ambli|shela|sanand|changodar/i.test(r.address ?? "");
  if ((r.latitude != null || r.address) && !inCity) return "outside Ahmedabad";
  if (!isRelevant(r.name, r.sourceCategory, r.website)) return "not water-purifier related";
  return null;
}

function subjectOf(b: Pick<Business, "name" | "googlePlaceId" | "latitude" | "longitude" | "area" | "address" | "websiteDomain">, phones: string[]): MatchSubject {
  return {
    name: b.name,
    phones,
    domain: b.websiteDomain,
    googlePlaceId: b.googlePlaceId,
    latitude: b.latitude,
    longitude: b.longitude,
    area: b.area,
    address: b.address,
  };
}

/** Find existing businesses that could be the same as `s`. */
async function findCandidates(s: MatchSubject) {
  const or: object[] = [];
  if (s.googlePlaceId) or.push({ googlePlaceId: s.googlePlaceId });
  if (s.phones.length) or.push({ phones: { some: { phone: { in: s.phones } } } });
  if (s.domain) or.push({ websiteDomain: s.domain });
  if (s.area) or.push({ area: s.area });
  if (s.latitude != null && s.longitude != null) {
    const d = 0.003; // ~300 m
    or.push({ latitude: { gte: s.latitude - d, lte: s.latitude + d }, longitude: { gte: s.longitude - d, lte: s.longitude + d } });
  }
  const nn = normalizeName(s.name);
  if (nn) or.push({ normalizedName: nn });
  if (!or.length) return [];
  return prisma.business.findMany({ where: { OR: or }, include: { phones: true }, take: 500 });
}

export async function ingestRecord(r: RawBusinessRecord, ctx: IngestContext = {}): Promise<{ outcome: IngestOutcome; businessId?: string; reason?: string }> {
  if (!ctx.skipRelevance) {
    const why = rejectReason(r);
    if (why) return { outcome: "rejected", reason: why };
  }
  const website = cleanWebsite(r.website);
  const domainRaw = websiteDomain(website);
  const domain = domainRaw && !isSharedDomain(domainRaw) ? domainRaw : null;
  const area = detectArea(r.address)?.name ?? detectArea(ctx.importArea)?.name ?? null;

  const data = {
    sourceName: r.sourceName ?? null,
    listingUrl: r.listingUrl ?? null,
    name: r.name.trim(),
    phones: JSON.stringify(r.phones),
    whatsapp: r.whatsapp ?? null,
    ownerName: r.ownerName ?? null,
    address: r.address ?? null,
    area,
    queriedArea: ctx.queriedArea ?? null,
    category: ctx.categoryId ?? mapCategoryText(r.sourceCategory),
    sourceCategory: r.sourceCategory ?? null,
    website,
    rating: r.rating ?? null,
    reviewCount: r.reviewCount ?? null,
    latitude: r.latitude ?? null,
    longitude: r.longitude ?? null,
    businessStatus: r.businessStatus ?? null,
    rawJson: JSON.stringify(r.raw ?? null),
    lastSeenAt: new Date(),
  };

  const existing = await prisma.sourceRecord.findUnique({
    where: { source_externalId: { source: r.source, externalId: r.externalId } },
  });

  if (existing) {
    // Seen before: refresh the record, keep history, keep earlier category/area evidence.
    await prisma.sourceRecord.update({
      where: { id: existing.id },
      data: {
        ...data,
        category: existing.category ?? data.category,
        queriedArea: existing.queriedArea ?? data.queriedArea,
      },
    });
    await prisma.recordSnapshot.create({
      data: { sourceRecordId: existing.id, jobId: ctx.jobId ?? null, rating: data.rating, reviewCount: data.reviewCount },
    });
    if (existing.businessId) {
      await rebuildBusiness(existing.businessId);
      return { outcome: "updated", businessId: existing.businessId };
    }
  }

  const subject: MatchSubject = {
    name: data.name,
    phones: r.phones,
    domain,
    googlePlaceId: r.source === "GOOGLE" ? r.externalId : null,
    latitude: data.latitude,
    longitude: data.longitude,
    area,
    address: data.address,
  };
  const candidates = await findCandidates(subject);
  const ranked = best(candidates.map((b) => ({ id: b.id, d: decide(subject, subjectOf(b, b.phones.map((p) => p.phone))) })));
  const top = ranked[0];

  const record =
    existing ??
    (await prisma.sourceRecord.create({ data: { ...data, source: r.source, externalId: r.externalId } }));
  if (!existing) {
    await prisma.recordSnapshot.create({
      data: { sourceRecordId: record.id, jobId: ctx.jobId ?? null, rating: data.rating, reviewCount: data.reviewCount },
    });
  }

  if (top?.d.action === "merge") {
    // decide() never auto-merges two different Google places; those are only flagged.
    await prisma.sourceRecord.update({
      where: { id: record.id },
      data: { businessId: top.id, matchReason: top.d.reason, matchScore: top.d.score },
    });
    await rebuildBusiness(top.id);
    return { outcome: "merged", businessId: top.id, reason: top.d.reason };
  }

  const business = await prisma.business.create({
    data: { name: data.name, normalizedName: normalizeName(data.name) },
  });
  await prisma.sourceRecord.update({
    where: { id: record.id },
    data: { businessId: business.id, matchReason: "new business", matchScore: null },
  });
  await rebuildBusiness(business.id);

  if (top?.d.action === "flag") {
    for (const f of ranked.filter((x) => x.d.action === "flag").slice(0, 3)) {
      const [a, b] = [f.id, business.id].sort();
      await prisma.possibleDuplicate.upsert({
        where: { businessAId_businessBId: { businessAId: a, businessBId: b } },
        create: { businessAId: a, businessBId: b, score: f.d.score, reasons: f.d.reason },
        update: { score: f.d.score, reasons: f.d.reason },
      });
    }
    return { outcome: "flagged", businessId: business.id, reason: top.d.reason };
  }
  return { outcome: "created", businessId: business.id };
}

/** Attach contacts found on a business's own website as a WEBSITE source record. */
export async function attachWebsiteRecord(
  businessId: string,
  site: string,
  phones: string[],
  whatsapp: string | undefined,
  pages: string[],
  error?: string,
) {
  const domain = websiteDomain(site) ?? site;
  const biz = await prisma.business.findUniqueOrThrow({ where: { id: businessId } });
  await prisma.sourceRecord.upsert({
    where: { source_externalId: { source: "WEBSITE", externalId: domain } },
    create: {
      source: "WEBSITE",
      externalId: domain,
      listingUrl: site,
      name: biz.name,
      phones: JSON.stringify(phones),
      whatsapp: whatsapp ?? null,
      website: site,
      rawJson: JSON.stringify({ pagesRead: pages, phones, whatsapp: whatsapp ?? null, error: error ?? null }),
      businessId,
      matchReason: "own website",
    },
    update: {
      phones: JSON.stringify(phones),
      whatsapp: whatsapp ?? null,
      rawJson: JSON.stringify({ pagesRead: pages, phones, whatsapp: whatsapp ?? null, error: error ?? null }),
      lastSeenAt: new Date(),
      businessId,
    },
  });
  await rebuildBusiness(businessId);
}

/** Merge business `dropId` into `keepId` (from duplicate review). */
export async function mergeBusinesses(keepId: string, dropId: string) {
  if (keepId === dropId) return;
  await prisma.sourceRecord.updateMany({
    where: { businessId: dropId },
    data: { businessId: keepId, matchReason: "merged manually" },
  });
  await prisma.business.delete({ where: { id: dropId } });
  await prisma.possibleDuplicate.updateMany({
    where: { OR: [{ businessAId: dropId }, { businessBId: dropId }], status: "OPEN" },
    data: { status: "MERGED" },
  });
  await rebuildBusiness(keepId);
}
