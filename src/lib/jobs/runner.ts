import { AREA_BY_ID } from "../config/areas";
import { CATEGORY_BY_ID } from "../config/categories";
import { GooglePlacesCollector } from "../collectors/google-places";
import { sleep } from "../collectors/http";
import { JustdialCollector } from "../collectors/justdial";
import { type Collector, type RawBusinessRecord } from "../collectors/types";
import { collectWebsiteContacts } from "../collectors/website";
import { prisma } from "../db";
import { attachWebsiteRecord, ingestRecord } from "../ingest";

export type JobSource = "GOOGLE" | "JUSTDIAL";
export const CITY_WIDE = "ahmedabad";

export interface JobOptions {
  areas: string[]; // area ids; "ahmedabad" = one city-wide search
  categories: string[];
  sources: JobSource[];
  limitPerTask?: number;
  maxTotal?: number | null;
  enrichWebsites?: boolean;
}

const MAX_ATTEMPTS = 3;

export function collectorFor(source: string): Collector {
  if (source === "GOOGLE") return new GooglePlacesCollector();
  if (source === "JUSTDIAL") return new JustdialCollector();
  throw new Error(`No collector for ${source}`);
}

export function areaName(id: string) {
  return id === CITY_WIDE ? "Ahmedabad" : (AREA_BY_ID.get(id)?.name ?? id);
}

export async function createJob(opts: JobOptions) {
  const areas = [...new Set(opts.areas)].filter((a) => a === CITY_WIDE || AREA_BY_ID.has(a));
  const categories = [...new Set(opts.categories)].filter((c) => CATEGORY_BY_ID.has(c));
  const sources = [...new Set(opts.sources)].filter((s) => s === "GOOGLE" || s === "JUSTDIAL");
  if (!areas.length || !categories.length || !sources.length) throw new Error("Pick at least one area, category and source.");
  const limitPerTask = Math.min(Math.max(opts.limitPerTask ?? 60, 1), 200);

  const tasks: { source: string; area: string; category: string }[] = [];
  for (const source of sources) for (const area of areas) for (const category of categories) tasks.push({ source, area, category });
  if (opts.enrichWebsites ?? process.env.WEBSITE_ENRICHMENT !== "false") tasks.push({ source: "WEBSITE", area: "-", category: "-" });

  return prisma.collectionJob.create({
    data: {
      areas: JSON.stringify(areas),
      categories: JSON.stringify(categories),
      sources: JSON.stringify(sources),
      limitPerTask,
      maxTotal: opts.maxTotal && opts.maxTotal > 0 ? opts.maxTotal : null,
      tasks: { create: tasks },
    },
    include: { tasks: true },
  });
}

async function log(jobId: string, level: "info" | "warn" | "error", message: string) {
  await prisma.jobLog.create({ data: { jobId, level, message: message.slice(0, 2000) } });
  if (process.env.JOB_LOG_STDOUT === "true") console.log(`[${level}] ${message}`);
}

const running = ((globalThis as unknown as { __runningJobs?: Set<string> }).__runningJobs ??= new Set<string>());

export function isRunningHere(jobId: string) {
  return running.has(jobId);
}

/** Start a job without awaiting it (used by the dashboard API). */
export function startJobInBackground(jobId: string) {
  if (running.has(jobId)) return false;
  void runJob(jobId).catch((e) => log(jobId, "error", `Runner crashed: ${(e as Error).message}`));
  return true;
}

/** Re-queue interrupted work. BLOCKED tasks are not retried: the source refused us. */
export async function prepareResume(jobId: string) {
  await prisma.jobTask.updateMany({ where: { jobId, status: { in: ["RUNNING", "FAILED"] } }, data: { status: "PENDING", attempts: 0 } });
  await prisma.collectionJob.update({ where: { id: jobId }, data: { status: "QUEUED", finishedAt: null } });
}

export async function cancelJob(jobId: string) {
  await prisma.collectionJob.update({ where: { id: jobId }, data: { status: "CANCELLED", finishedAt: new Date() } });
}

async function jobStatus(jobId: string) {
  return (await prisma.collectionJob.findUnique({ where: { id: jobId }, select: { status: true } }))?.status;
}

export async function runJob(jobId: string) {
  if (running.has(jobId)) return;
  running.add(jobId);
  try {
    const job = await prisma.collectionJob.findUniqueOrThrow({ where: { id: jobId } });
    if (job.status === "COMPLETED" || job.status === "CANCELLED") return;
    await prisma.collectionJob.update({ where: { id: jobId }, data: { status: "RUNNING", startedAt: job.startedAt ?? new Date() } });
    await log(jobId, "info", `Job started (${job.sources} · limit ${job.limitPerTask}/task${job.maxTotal ? ` · max ${job.maxTotal}` : ""})`);

    const stoppedSources = new Set<string>();
    while (true) {
      if ((await jobStatus(jobId)) === "CANCELLED") {
        await log(jobId, "warn", "Job cancelled.");
        return;
      }
      const task = await prisma.jobTask.findFirst({ where: { jobId, status: "PENDING" }, orderBy: { id: "asc" } });
      if (!task) break;
      if (stoppedSources.has(task.source)) {
        await prisma.jobTask.update({ where: { id: task.id }, data: { status: "SKIPPED", error: `${task.source} stopped earlier in this job` } });
        continue;
      }
      const current = await prisma.collectionJob.findUniqueOrThrow({ where: { id: jobId } });
      if (current.maxTotal && current.found >= current.maxTotal && task.source !== "WEBSITE") {
        await prisma.jobTask.update({ where: { id: task.id }, data: { status: "SKIPPED", error: "job maximum reached" } });
        continue;
      }
      if (task.source === "WEBSITE") await runWebsiteTask(jobId, task.id);
      else {
        const stop = await runCollectTask(jobId, task.id);
        if (stop) stoppedSources.add(task.source);
      }
    }

    const tasks = await prisma.jobTask.groupBy({ by: ["status"], where: { jobId }, _count: true });
    const summary = tasks.map((t) => `${t.status}: ${t._count}`).join(", ");
    const allFailed = tasks.every((t) => ["FAILED", "BLOCKED", "SKIPPED"].includes(t.status));
    await prisma.collectionJob.update({
      where: { id: jobId },
      data: { status: allFailed ? "FAILED" : "COMPLETED", finishedAt: new Date() },
    });
    await log(jobId, "info", `Job finished. Tasks — ${summary}`);
  } finally {
    running.delete(jobId);
  }
}

/** Runs one source × area × category task. Returns true if the whole source must stop for this job. */
async function runCollectTask(jobId: string, taskId: string): Promise<boolean> {
  let task = await prisma.jobTask.update({ where: { id: taskId }, data: { status: "RUNNING" } });
  const job = await prisma.collectionJob.findUniqueOrThrow({ where: { id: jobId } });
  const collector = collectorFor(task.source);
  const label = `${task.source} · ${areaName(task.area)} · ${CATEGORY_BY_ID.get(task.category)?.label ?? task.category}`;

  const unavailable = collector.unavailableReason();
  if (unavailable) {
    await prisma.jobTask.update({ where: { id: taskId }, data: { status: "SKIPPED", error: unavailable } });
    await log(jobId, "warn", `${task.source} skipped: ${unavailable}`);
    return true;
  }

  while (task.attempts < MAX_ATTEMPTS) {
    try {
      const gen = collector.pages({
        area: areaName(task.area),
        categoryId: task.category,
        pageToken: task.pageToken,
        limit: Math.max(0, job.limitPerTask - task.collected),
        log: (level, message) => log(jobId, level, `${label}: ${message}`),
      });
      for await (const page of gen) {
        const counts = await ingestPage(jobId, page.records, areaName(task.area), task.category);
        task = await prisma.jobTask.update({
          where: { id: taskId },
          data: { pageToken: page.nextPageToken ?? null, pages: { increment: 1 }, collected: { increment: page.records.length } },
        });
        await log(jobId, "info", `${label}: page ${task.pages} — ${page.records.length} found, ${counts.created} new, ${counts.merged} merged/updated, ${counts.rejected} rejected`);
        const status = await jobStatus(jobId);
        if (status === "CANCELLED") {
          await prisma.jobTask.update({ where: { id: taskId }, data: { status: "PENDING" } });
          return false;
        }
        const j = await prisma.collectionJob.findUniqueOrThrow({ where: { id: jobId } });
        if (j.maxTotal && j.found >= j.maxTotal) break;
      }
      await prisma.jobTask.update({ where: { id: taskId }, data: { status: "DONE", error: null } });
      return false;
    } catch (e) {
      const err = e as Error & { kind?: string; retryAfterMs?: number };
      await prisma.collectionJob.update({ where: { id: jobId }, data: { errors: { increment: 1 } } });
      if (err.kind === "blocked") {
        await prisma.jobTask.update({ where: { id: taskId }, data: { status: "BLOCKED", error: err.message } });
        await log(jobId, "error", `${label}: blocked — ${err.message}. ${task.source} stopped for this job (not bypassed).`);
        return true;
      }
      if (err.kind === "fatal") {
        await prisma.jobTask.update({ where: { id: taskId }, data: { status: "FAILED", error: err.message } });
        await log(jobId, "error", `${label}: ${err.message}. ${task.source} stopped for this job.`);
        return true;
      }
      task = await prisma.jobTask.update({ where: { id: taskId }, data: { attempts: { increment: 1 }, error: err.message } });
      const wait = err.retryAfterMs ?? 2000 * 2 ** task.attempts;
      await log(jobId, "warn", `${label}: attempt ${task.attempts}/${MAX_ATTEMPTS} failed — ${err.message}${task.attempts < MAX_ATTEMPTS ? `; retrying in ${Math.round(wait / 1000)} s from the last checkpoint` : ""}`);
      if (task.attempts < MAX_ATTEMPTS) await sleep(wait);
    }
  }
  await prisma.jobTask.update({ where: { id: taskId }, data: { status: "FAILED" } });
  return false;
}

async function ingestPage(jobId: string, records: RawBusinessRecord[], queriedArea: string, categoryId: string) {
  const counts = { created: 0, merged: 0, rejected: 0 };
  for (const r of records) {
    try {
      const res = await ingestRecord(r, { jobId, queriedArea, categoryId });
      if (res.outcome === "rejected") counts.rejected++;
      else if (res.outcome === "created" || res.outcome === "flagged") counts.created++;
      else counts.merged++;
    } catch (e) {
      await log(jobId, "error", `Could not store "${r.name}": ${(e as Error).message}`);
    }
  }
  await prisma.collectionJob.update({
    where: { id: jobId },
    data: {
      found: { increment: records.length - counts.rejected },
      created: { increment: counts.created },
      merged: { increment: counts.merged },
      rejected: { increment: counts.rejected },
    },
  });
  return counts;
}

/** Enrich businesses touched by this job that list their own website and were not enriched yet. */
async function runWebsiteTask(jobId: string, taskId: string) {
  await prisma.jobTask.update({ where: { id: taskId }, data: { status: "RUNNING" } });
  const targets = await prisma.business.findMany({
    where: {
      websiteDomain: { not: null },
      records: { some: { snapshots: { some: { jobId } } } },
      NOT: { records: { some: { source: "WEBSITE" } } },
    },
    select: { id: true, website: true, name: true },
  });
  await log(jobId, "info", `Website enrichment: ${targets.length} business websites to read`);
  let done = 0;
  for (const b of targets) {
    if ((await jobStatus(jobId)) === "CANCELLED") {
      await prisma.jobTask.update({ where: { id: taskId }, data: { status: "PENDING" } });
      return;
    }
    try {
      const c = await collectWebsiteContacts(b.website!);
      await attachWebsiteRecord(b.id, b.website!, c.phones, c.whatsapp, c.pagesRead);
      done++;
    } catch (e) {
      const err = e as Error & { kind?: string };
      // Record the attempt so the site is not hammered again on resume.
      await attachWebsiteRecord(b.id, b.website!, [], undefined, [], err.message);
      await log(jobId, err.kind === "blocked" ? "warn" : "info", `Website ${b.website}: ${err.message}`);
    }
    await prisma.jobTask.update({ where: { id: taskId }, data: { collected: { increment: 1 } } });
  }
  await prisma.jobTask.update({ where: { id: taskId }, data: { status: "DONE" } });
  await log(jobId, "info", `Website enrichment done: ${done}/${targets.length} sites read`);
}
