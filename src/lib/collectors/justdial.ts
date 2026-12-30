import * as cheerio from "cheerio";
import { createHash } from "node:crypto";
import { CATEGORY_BY_ID } from "../config/categories";
import { extractPhones } from "../normalize";
import { politeFetchHtml } from "./http";
import type { CollectContext, CollectPage, Collector, RawBusinessRecord } from "./types";

/**
 * Justdial has no public API, and its terms of use restrict automated access.
 *
 * Main path: import files you obtained legitimately (see csv-import.ts / `npm run import`).
 *
 * Optional live path (JUSTDIAL_LIVE_FETCH=true, only if you have permission):
 *  - honours robots.txt for every URL (http.ts),
 *  - waits JUSTDIAL_DELAY_MS (default 5 s) between requests,
 *  - identifies itself with CRAWLER_USER_AGENT (no browser impersonation),
 *  - reads only schema.org JSON-LD published in the page,
 *  - stops the task on any CAPTCHA / 403 / block page (BlockedError), never retries it.
 */
export class JustdialCollector implements Collector {
  source = "JUSTDIAL" as const;

  unavailableReason() {
    return process.env.JUSTDIAL_LIVE_FETCH === "true"
      ? null
      : "Justdial live fetch is disabled (JUSTDIAL_LIVE_FETCH=false). Use Import on the Collect page for Justdial data.";
  }

  static searchUrl(area: string, categoryId: string, page: number) {
    const cat = CATEGORY_BY_ID.get(categoryId);
    if (!cat) throw new Error(`Unknown category ${categoryId}`);
    const slug = (s: string) => s.replace(/&/g, "and").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const where = area.toLowerCase() === "ahmedabad" ? "" : `-in-${slug(area)}`;
    return `https://www.justdial.com/Ahmedabad/${slug(cat.justdialTerm)}${where}${page > 1 ? `/page-${page}` : ""}`;
  }

  async *pages(ctx: CollectContext): AsyncGenerator<CollectPage> {
    let page = Number(ctx.pageToken) || 1;
    let yielded = 0;
    const maxPages = 10;
    const delay = Number(process.env.JUSTDIAL_DELAY_MS || 5000);
    while (yielded < ctx.limit && page <= maxPages) {
      const url = JustdialCollector.searchUrl(ctx.area, ctx.categoryId, page);
      const html = await politeFetchHtml(url, { minDelayMs: Math.max(delay, 5000) });
      const records = parseJustdialJsonLd(html, url);
      if (!records.length) {
        await ctx.log("warn", `Justdial: no structured listing data on ${url}; stopping this task.`);
        return;
      }
      const take = records.slice(0, ctx.limit - yielded);
      yielded += take.length;
      page += 1;
      const done = yielded >= ctx.limit || page > maxPages;
      yield { records: take, nextPageToken: done ? null : String(page) };
    }
  }
}

type JsonLd = Record<string, unknown>;

function flattenJsonLd(node: unknown, out: JsonLd[] = []): JsonLd[] {
  if (Array.isArray(node)) node.forEach((n) => flattenJsonLd(n, out));
  else if (node && typeof node === "object") {
    const o = node as JsonLd;
    out.push(o);
    if (o["@graph"]) flattenJsonLd(o["@graph"], out);
    if (o.itemListElement) flattenJsonLd(o.itemListElement, out);
    if (o.item) flattenJsonLd(o.item, out);
  }
  return out;
}

const BUSINESS_TYPES = /LocalBusiness|Store|Organization|HomeAndConstructionBusiness|ProfessionalService/i;

/** Extract businesses from JSON-LD blocks. Only fields present in the markup are used. */
export function parseJustdialJsonLd(html: string, pageUrl: string): RawBusinessRecord[] {
  const $ = cheerio.load(html);
  const nodes: JsonLd[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      flattenJsonLd(JSON.parse($(el).text()), nodes);
    } catch {
      /* ignore malformed block */
    }
  });
  const out: RawBusinessRecord[] = [];
  const seen = new Set<string>();
  for (const n of nodes) {
    const type = String(n["@type"] ?? "");
    if (!BUSINESS_TYPES.test(type) || !n.name) continue;
    const addr = n.address as JsonLd | string | undefined;
    const address =
      typeof addr === "string"
        ? addr
        : addr
          ? [addr.streetAddress, addr.addressLocality, addr.addressRegion, addr.postalCode].filter(Boolean).join(", ")
          : undefined;
    const geo = n.geo as JsonLd | undefined;
    const agg = n.aggregateRating as JsonLd | undefined;
    const url = typeof n.url === "string" ? n.url : undefined;
    const name = String(n.name).trim();
    const id = url ?? createHash("sha1").update(`${name}|${address ?? ""}`).digest("hex").slice(0, 20);
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      source: "JUSTDIAL",
      externalId: id,
      listingUrl: url ?? pageUrl,
      name,
      phones: extractPhones(...([] as unknown[]).concat(n.telephone ?? []).map(String)),
      address,
      rating: agg?.ratingValue != null ? Number(agg.ratingValue) : undefined,
      reviewCount: agg?.ratingCount != null ? Number(agg.ratingCount) : agg?.reviewCount != null ? Number(agg.reviewCount) : undefined,
      latitude: geo?.latitude != null ? Number(geo.latitude) : undefined,
      longitude: geo?.longitude != null ? Number(geo.longitude) : undefined,
      raw: n,
    });
  }
  return out;
}
