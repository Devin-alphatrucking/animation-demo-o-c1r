import ExcelJS from "exceljs";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { AREA_BY_ID, PRIORITY_AREAS } from "./config/areas";
import { CATEGORIES, CATEGORY_BY_ID } from "./config/categories";
import { prisma } from "./db";
import { parseJsonArray } from "./normalize";
import { type BusinessFilters, buildWhere } from "./queries";

export interface ExportSet {
  id: string;
  label: string;
  filters: BusinessFilters;
  fileBase: string;
}

/** The predefined lists: all of Ahmedabad, each priority area, each category. */
export const EXPORT_SETS: ExportSet[] = [
  { id: "all", label: "All Ahmedabad Businesses", filters: {}, fileBase: "ahmedabad-all-businesses" },
  ...PRIORITY_AREAS.map((a) => ({ id: `area-${a.id}`, label: `${a.name} Businesses`, filters: { area: a.id }, fileBase: `${a.id}-businesses` })),
  ...CATEGORIES.map((c) => ({ id: `category-${c.id}`, label: c.label, filters: { category: c.id }, fileBase: `category-${c.id}` })),
];

export function exportSetById(id: string) {
  return EXPORT_SETS.find((s) => s.id === id);
}

type Row = Record<string, string | number | null>;

/** Excel/Sheets read "+91 98250 12345" as a formula; national format ("098250 12345") stays text. */
function phoneForCsv(e164?: string | null) {
  if (!e164) return "";
  return parsePhoneNumberFromString(e164)?.formatNational() ?? e164;
}
function phoneIntl(e164?: string | null) {
  if (!e164) return "";
  return parsePhoneNumberFromString(e164)?.formatInternational() ?? e164;
}

export const COLUMNS = [
  "Business Name", "Category", "All Categories", "Owner / Contact Person", "Primary Phone", "Alternate Phones",
  "WhatsApp", "Address", "Area", "Website", "Google Maps URL", "Justdial URL", "Google Rating", "Google Reviews",
  "Justdial Rating", "Justdial Reviews", "Latitude", "Longitude", "Data Sources", "First Collected", "Last Collected",
  "Business ID",
] as const;

export async function fetchExportRows(filters: BusinessFilters, phoneFmt: "csv" | "intl"): Promise<Row[]> {
  const rows = await prisma.business.findMany({
    where: buildWhere(filters),
    include: { categories: true },
    orderBy: [{ area: "asc" }, { name: "asc" }],
  });
  const fmt = phoneFmt === "csv" ? phoneForCsv : phoneIntl;
  return rows.map((b) => ({
    "Business Name": b.name,
    Category: b.primaryCategory ? (CATEGORY_BY_ID.get(b.primaryCategory)?.label ?? b.primaryCategory) : "",
    "All Categories": b.categories.map((c) => CATEGORY_BY_ID.get(c.category)?.label ?? c.category).join("; "),
    "Owner / Contact Person": b.ownerName ?? "",
    "Primary Phone": fmt(b.primaryPhone),
    "Alternate Phones": parseJsonArray(b.alternatePhones).map(fmt).join("; "),
    WhatsApp: fmt(b.whatsapp),
    Address: b.address ?? "",
    Area: b.area ?? "",
    Website: b.website ?? "",
    "Google Maps URL": b.googleMapsUrl ?? "",
    "Justdial URL": b.justdialUrl ?? "",
    "Google Rating": b.googleRating,
    "Google Reviews": b.googleReviewCount,
    "Justdial Rating": b.justdialRating,
    "Justdial Reviews": b.justdialReviewCount,
    Latitude: b.latitude,
    Longitude: b.longitude,
    "Data Sources": parseJsonArray(b.sources).join(", "),
    "First Collected": b.firstSeenAt.toISOString().slice(0, 10),
    "Last Collected": b.lastSeenAt.toISOString().slice(0, 10),
    "Business ID": b.id,
  }));
}

function csvCell(v: string | number | null): string {
  if (v == null) return "";
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; // CSV formula-injection guard
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: Row[]): string {
  const lines = [COLUMNS.map(csvCell).join(",")];
  for (const r of rows) lines.push(COLUMNS.map((c) => csvCell(r[c] ?? null)).join(","));
  return `﻿${lines.join("\r\n")}\r\n`; // BOM so Excel opens UTF-8 correctly
}

function addSheet(wb: ExcelJS.Workbook, name: string, rows: Row[]) {
  const ws = wb.addWorksheet(name.slice(0, 31).replace(/[\\/?*[\]:]/g, "-"));
  ws.columns = COLUMNS.map((c) => ({
    header: c,
    key: c,
    width: c === "Address" ? 60 : c === "Business Name" ? 36 : /URL|Website/.test(c) ? 40 : c === "Business ID" ? 28 : 18,
  }));
  rows.forEach((r) => ws.addRow(r));
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E7490" } };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNS.length } };
  // Keep phones as text so Excel never turns them into numbers.
  for (const col of ["Primary Phone", "Alternate Phones", "WhatsApp"]) ws.getColumn(col).numFmt = "@";
  return ws;
}

export async function toXlsx(sheets: { name: string; rows: Row[] }[], meta: { title: string; filters?: string }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Ahmedabad RO Lead System";
  wb.created = new Date();
  for (const s of sheets) addSheet(wb, s.name, s.rows);
  const info = wb.addWorksheet("About");
  info.addRows([
    ["Export", meta.title],
    ["Generated", new Date().toISOString()],
    ["Filters", meta.filters ?? "none"],
    ["Rows", sheets.reduce((n, s) => n + s.rows.length, 0)],
    ["Note", "Only data published by the listed sources is included; empty cells mean the source did not state it."],
  ]);
  info.getColumn(1).font = { bold: true };
  info.getColumn(1).width = 14;
  info.getColumn(2).width = 100;
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Category-wise workbook: one sheet per category. */
export async function categoryWorkbook() {
  const sheets = [];
  for (const c of CATEGORIES) sheets.push({ name: c.label, rows: await fetchExportRows({ category: c.id }, "intl") });
  return toXlsx(sheets, { title: "Category-wise business lists" });
}

export function describeFilters(f: BusinessFilters): string {
  const parts: string[] = [];
  if (f.area) parts.push(`area=${f.area === "unknown" ? "unknown" : (AREA_BY_ID.get(f.area)?.name ?? f.area)}`);
  if (f.category) parts.push(`category=${CATEGORY_BY_ID.get(f.category)?.label ?? f.category}`);
  if (f.source) parts.push(`source=${f.source}`);
  if (f.q) parts.push(`name~${f.q}`);
  if (f.phone) parts.push(`phone~${f.phone}`);
  if (f.hasWebsite) parts.push(`website=${f.hasWebsite}`);
  if (f.hasPhone) parts.push(`phone listed=${f.hasPhone}`);
  return parts.join(", ") || "none";
}

export function exportFileName(base: string, ext: "csv" | "xlsx") {
  return `${base}-${new Date().toISOString().slice(0, 10)}.${ext}`;
}
