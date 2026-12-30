import type { Prisma } from "@prisma/client";
import { AREA_BY_ID } from "./config/areas";
import { prisma } from "./db";

export interface BusinessFilters {
  q?: string;
  phone?: string;
  area?: string; // area id, or "unknown"
  category?: string;
  source?: string; // GOOGLE | JUSTDIAL | IMPORT | WEBSITE | BOTH
  hasWebsite?: "yes" | "no";
  hasPhone?: "yes" | "no";
}

export function filtersFromParams(p: URLSearchParams | Record<string, string | string[] | undefined>): BusinessFilters {
  const get = (k: string) => {
    const v = p instanceof URLSearchParams ? p.get(k) : p[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s && s.trim() ? s.trim() : undefined;
  };
  const yn = (v?: string) => (v === "yes" || v === "no" ? v : undefined);
  return {
    q: get("q"),
    phone: get("phone"),
    area: get("area"),
    category: get("category"),
    source: get("source"),
    hasWebsite: yn(get("hasWebsite")),
    hasPhone: yn(get("hasPhone")),
  };
}

export function buildWhere(f: BusinessFilters): Prisma.BusinessWhereInput {
  const and: Prisma.BusinessWhereInput[] = [];
  if (f.q) and.push({ OR: [{ name: { contains: f.q } }, { normalizedName: { contains: f.q.toLowerCase() } }] });
  if (f.phone) {
    const digits = f.phone.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    if (digits) and.push({ phones: { some: { phone: { contains: digits } } } });
  }
  if (f.area === "unknown") and.push({ area: null });
  else if (f.area) and.push({ area: AREA_BY_ID.get(f.area)?.name ?? f.area });
  if (f.category) and.push({ categories: { some: { category: f.category } } });
  if (f.source === "BOTH") and.push({ sources: { contains: '"GOOGLE"' } }, { sources: { contains: '"JUSTDIAL"' } });
  else if (f.source) and.push({ sources: { contains: `"${f.source}"` } });
  if (f.hasWebsite === "yes") and.push({ website: { not: null } });
  if (f.hasWebsite === "no") and.push({ website: null });
  if (f.hasPhone === "yes") and.push({ primaryPhone: { not: null } });
  if (f.hasPhone === "no") and.push({ primaryPhone: null });
  return and.length ? { AND: and } : {};
}

export async function listBusinesses(f: BusinessFilters, page = 1, pageSize = 50) {
  const where = buildWhere(f);
  const [total, rows] = await Promise.all([
    prisma.business.count({ where }),
    prisma.business.findMany({
      where,
      orderBy: [{ area: "asc" }, { name: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { categories: true },
    }),
  ]);
  return { total, rows, page, pageSize };
}

export async function dashboardStats() {
  const listing = { source: { in: ["GOOGLE", "JUSTDIAL", "IMPORT"] } };
  const [
    unique,
    records,
    google,
    justdial,
    imported,
    withPhone,
    withWebsite,
    withWhatsapp,
    bothSources,
    possibleDup,
    linkedListingRecords,
    businessesWithListing,
    areaGroups,
    categoryGroups,
  ] = await Promise.all([
    prisma.business.count(),
    prisma.sourceRecord.count({ where: listing }),
    prisma.sourceRecord.count({ where: { source: "GOOGLE" } }),
    prisma.sourceRecord.count({ where: { source: "JUSTDIAL" } }),
    prisma.sourceRecord.count({ where: { source: "IMPORT" } }),
    prisma.business.count({ where: { primaryPhone: { not: null } } }),
    prisma.business.count({ where: { website: { not: null } } }),
    prisma.business.count({ where: { whatsapp: { not: null } } }),
    prisma.business.count({ where: { AND: [{ sources: { contains: '"GOOGLE"' } }, { sources: { contains: '"JUSTDIAL"' } }] } }),
    prisma.possibleDuplicate.count({ where: { status: "OPEN" } }),
    prisma.sourceRecord.count({ where: { ...listing, businessId: { not: null } } }),
    prisma.business.count({ where: { records: { some: listing } } }),
    prisma.business.groupBy({ by: ["area"], _count: { _all: true } }),
    prisma.businessCategory.groupBy({ by: ["category"], _count: { _all: true } }),
  ]);
  return {
    unique,
    records,
    google,
    justdial,
    imported,
    withPhone,
    withoutPhone: unique - withPhone,
    withWebsite,
    withWhatsapp,
    bothSources,
    possibleDup,
    duplicatesMerged: Math.max(0, linkedListingRecords - businessesWithListing),
    areas: areaGroups.map((g) => ({ area: g.area, count: g._count._all })).sort((a, b) => b.count - a.count),
    categories: categoryGroups.map((g) => ({ category: g.category, count: g._count._all })).sort((a, b) => b.count - a.count),
  };
}
