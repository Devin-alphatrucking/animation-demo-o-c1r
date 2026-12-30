import { parseImportFile, rowsToRecords } from "./collectors/csv-import";
import type { SourceName } from "./collectors/types";
import { prisma } from "./db";
import { ingestRecord } from "./ingest";

/**
 * Import a file of listings (Justdial data you obtained legitimately, or another permitted
 * directory's export). Recorded as a completed job so it shows in the job history.
 */
export async function importFile(content: string, filename: string, source: "JUSTDIAL" | "IMPORT", sourceName?: string) {
  const rows = parseImportFile(content, filename);
  const { records, skipped, mappedColumns } = rowsToRecords(rows, source as SourceName, sourceName ?? (source === "JUSTDIAL" ? "Justdial" : undefined));
  const job = await prisma.collectionJob.create({
    data: {
      status: "RUNNING",
      areas: "[]",
      categories: "[]",
      sources: JSON.stringify([source]),
      limitPerTask: records.length,
      startedAt: new Date(),
      logs: { create: { level: "info", message: `Import of ${filename}: ${rows.length} rows, columns mapped: ${mappedColumns.join(", ")}` } },
    },
  });
  const counts = { created: 0, merged: 0, rejected: 0, errors: 0 };
  const rejectedReasons: Record<string, number> = {};
  for (const r of records) {
    try {
      const res = await ingestRecord(r, { jobId: job.id, importArea: r.importArea });
      if (res.outcome === "rejected") {
        counts.rejected++;
        rejectedReasons[res.reason ?? "?"] = (rejectedReasons[res.reason ?? "?"] ?? 0) + 1;
      } else if (res.outcome === "created" || res.outcome === "flagged") counts.created++;
      else counts.merged++;
    } catch (e) {
      counts.errors++;
      await prisma.jobLog.create({ data: { jobId: job.id, level: "error", message: `${r.name}: ${(e as Error).message}` } });
    }
  }
  await prisma.collectionJob.update({
    where: { id: job.id },
    data: {
      status: "COMPLETED",
      finishedAt: new Date(),
      found: records.length - counts.rejected,
      created: counts.created,
      merged: counts.merged,
      rejected: counts.rejected,
      errors: counts.errors,
      logs: {
        create: {
          level: "info",
          message: `Import done: ${counts.created} new, ${counts.merged} merged/updated, ${counts.rejected} rejected ${JSON.stringify(rejectedReasons)}, ${skipped.length} rows skipped`,
        },
      },
    },
  });
  return { jobId: job.id, rows: rows.length, mappedColumns, skipped, rejectedReasons, ...counts };
}
