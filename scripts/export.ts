/** Write every predefined export (CSV + XLSX) and the category workbook to ./exports */
import "./_env";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EXPORT_SETS, categoryWorkbook, describeFilters, exportFileName, fetchExportRows, toCsv, toXlsx } from "../src/lib/export";
import { prisma } from "../src/lib/db";

async function main() {
  const dir = join(process.cwd(), "exports", new Date().toISOString().slice(0, 10));
  mkdirSync(dir, { recursive: true });
  for (const set of EXPORT_SETS) {
    const csvRows = await fetchExportRows(set.filters, "csv");
    writeFileSync(join(dir, exportFileName(set.fileBase, "csv")), toCsv(csvRows));
    const xRows = await fetchExportRows(set.filters, "intl");
    writeFileSync(join(dir, exportFileName(set.fileBase, "xlsx")), await toXlsx([{ name: set.label, rows: xRows }], { title: set.label, filters: describeFilters(set.filters) }));
    console.log(`${set.label}: ${csvRows.length} rows`);
  }
  writeFileSync(join(dir, exportFileName("category-wise-workbook", "xlsx")), await categoryWorkbook());
  console.log(`Written to ${dir}`);
}
main().finally(() => prisma.$disconnect());
