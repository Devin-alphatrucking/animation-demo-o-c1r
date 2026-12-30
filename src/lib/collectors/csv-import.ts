import { createHash } from "node:crypto";
import { extractPhones, normalizeName, normalizePhone } from "../normalize";
import type { RawBusinessRecord, SourceName } from "./types";

/** RFC 4180 CSV parser (quoted fields, escaped quotes, CRLF/LF, BOM). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

/** Accepted header names (case/space-insensitive) for each field. */
const COLUMN_ALIASES: Record<string, string[]> = {
  name: ["name", "business name", "businessname", "company", "company name", "shop name", "title"],
  phone: ["phone", "phone number", "mobile", "mobile number", "contact", "contact number", "primary phone", "telephone"],
  altPhone: ["alternate phone", "alternate phones", "alt phone", "phone 2", "other phones", "landline"],
  whatsapp: ["whatsapp", "whatsapp number", "whatsapp no"],
  owner: ["owner", "owner name", "contact person", "contact name", "proprietor"],
  address: ["address", "full address", "business address", "location"],
  area: ["area", "locality", "sub area"],
  category: ["category", "categories", "business category", "type"],
  rating: ["rating", "justdial rating", "jd rating", "stars"],
  reviews: ["reviews", "review count", "ratings count", "votes", "no of ratings"],
  url: ["url", "listing url", "justdial url", "jd url", "link", "profile url"],
  website: ["website", "web site", "site"],
  lat: ["lat", "latitude"],
  lng: ["lng", "lon", "long", "longitude"],
  id: ["id", "listing id", "docid", "external id"],
};

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function mapHeaders(headers: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  headers.forEach((h, i) => {
    const n = norm(h);
    for (const [key, aliases] of Object.entries(COLUMN_ALIASES)) {
      if (out[key] === undefined && aliases.includes(n)) out[key] = i;
    }
  });
  return out;
}

const num = (v?: string) => {
  if (v == null || v.trim() === "") return undefined;
  const n = Number(v.replace(/[^\d.\-]/g, ""));
  return Number.isFinite(n) ? n : undefined;
};

/**
 * Stable id for an imported row without its own id: listing URL, else name + first phone,
 * else name + address. Re-importing the same file updates rows instead of duplicating them.
 */
function stableId(name: string, phones: string[], address?: string, url?: string) {
  const basis = url || `${normalizeName(name)}|${phones[0] ?? ""}|${phones[0] ? "" : (address ?? "").toLowerCase()}`;
  return createHash("sha1").update(basis).digest("hex").slice(0, 20);
}

export interface ImportResult {
  records: (RawBusinessRecord & { importArea?: string })[];
  skipped: { row: number; reason: string }[];
  mappedColumns: string[];
}

/** Convert rows of an import file (CSV or JSON objects) into raw records. Nothing is inferred. */
export function rowsToRecords(
  rows: Record<string, string>[],
  source: SourceName,
  sourceName?: string,
): ImportResult {
  const headers = rows.length ? Object.keys(rows[0]) : [];
  const map = mapHeaders(headers);
  const get = (r: Record<string, string>, k: string) => (map[k] !== undefined ? r[headers[map[k]]]?.trim() : undefined) || undefined;
  const records: ImportResult["records"] = [];
  const skipped: ImportResult["skipped"] = [];
  if (map.name === undefined) {
    return { records, skipped: [{ row: 0, reason: "No business-name column found" }], mappedColumns: Object.keys(map) };
  }
  rows.forEach((r, idx) => {
    const name = get(r, "name");
    if (!name) {
      skipped.push({ row: idx + 2, reason: "missing name" });
      return;
    }
    const phones = extractPhones(get(r, "phone"), get(r, "altPhone"));
    const url = get(r, "url");
    const address = get(r, "address");
    const wa = normalizePhone(get(r, "whatsapp"));
    records.push({
      source,
      sourceName,
      externalId: get(r, "id") || stableId(name, phones, address, url),
      listingUrl: url,
      name,
      phones,
      whatsapp: wa ?? undefined,
      ownerName: get(r, "owner"),
      address,
      importArea: get(r, "area"),
      sourceCategory: get(r, "category"),
      website: get(r, "website"),
      rating: num(get(r, "rating")),
      reviewCount: num(get(r, "reviews")),
      latitude: num(get(r, "lat")),
      longitude: num(get(r, "lng")),
      raw: r,
    });
  });
  return { records, skipped, mappedColumns: Object.keys(map) };
}

export function parseImportFile(content: string, filename: string): Record<string, string>[] {
  if (filename.toLowerCase().endsWith(".json")) {
    const data = JSON.parse(content);
    const arr = Array.isArray(data) ? data : (data.records ?? data.results ?? []);
    return arr.map((o: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v == null ? "" : String(v)])),
    );
  }
  const rows = parseCsv(content);
  if (!rows.length) return [];
  const [header, ...body] = rows;
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}
