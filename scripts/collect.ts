/**
 * Create and run a collection job from the command line.
 *   npm run collect -- --areas bopal,south-bopal,ambli,ghuma --categories all --sources GOOGLE --limit 60
 *   --areas priority | all | ahmedabad (one city-wide search) | comma list of area ids
 */
import "./_env";
import { arg, flag, list } from "./_env";
import { AREAS, PRIORITY_AREAS } from "../src/lib/config/areas";
import { CATEGORIES } from "../src/lib/config/categories";
import { createJob, runJob, type JobSource } from "../src/lib/jobs/runner";
import { prisma } from "../src/lib/db";

async function main() {
  const a = arg("areas") ?? "priority";
  const areas = a === "priority" ? PRIORITY_AREAS.map((x) => x.id) : a === "all" ? AREAS.map((x) => x.id) : list(a);
  const c = arg("categories") ?? "all";
  const categories = c === "all" ? CATEGORIES.map((x) => x.id) : list(c);
  const sources = list(arg("sources") ?? "GOOGLE").map((s) => s.toUpperCase()) as JobSource[];
  const job = await createJob({
    areas,
    categories,
    sources,
    limitPerTask: Number(arg("limit") ?? 60),
    maxTotal: arg("max") ? Number(arg("max")) : null,
    enrichWebsites: !flag("no-websites"),
  });
  console.log(`Job ${job.id}: ${job.tasks.length} tasks`);
  await runJob(job.id);
  const done = await prisma.collectionJob.findUniqueOrThrow({ where: { id: job.id } });
  console.log(`Status ${done.status} · found ${done.found} · new ${done.created} · merged/updated ${done.merged} · rejected ${done.rejected} · errors ${done.errors}`);
}
main().finally(() => prisma.$disconnect());
