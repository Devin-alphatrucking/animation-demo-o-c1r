import type { NextRequest } from "next/server";
import {
  categoryWorkbook,
  describeFilters,
  exportFileName,
  exportSetById,
  fetchExportRows,
  toCsv,
  toXlsx,
} from "@/lib/export";
import { filtersFromParams } from "@/lib/queries";

export const dynamic = "force-dynamic";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** /api/export?format=csv|xlsx&set=<export set id>  or  &<business filters> */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const format = p.get("format") === "xlsx" ? "xlsx" : "csv";
  const setId = p.get("set");
  const disposition = (name: string) => `attachment; filename="${name}"`;

  if (setId === "category-workbook") {
    const buf = await categoryWorkbook();
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": XLSX, "Content-Disposition": disposition(exportFileName("category-wise-workbook", "xlsx")) },
    });
  }
  const set = setId ? exportSetById(setId) : null;
  if (setId && !set) return Response.json({ error: "Unknown export set" }, { status: 404 });
  const filters = set ? set.filters : filtersFromParams(p);
  const base = set ? set.fileBase : "filtered-businesses";
  const title = set ? set.label : "Filtered businesses";

  if (format === "csv") {
    const rows = await fetchExportRows(filters, "csv");
    return new Response(toCsv(rows), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": disposition(exportFileName(base, "csv")) },
    });
  }
  const rows = await fetchExportRows(filters, "intl");
  const buf = await toXlsx([{ name: title, rows }], { title, filters: describeFilters(filters) });
  return new Response(new Uint8Array(buf), {
    headers: { "Content-Type": XLSX, "Content-Disposition": disposition(exportFileName(base, "xlsx")) },
  });
}
