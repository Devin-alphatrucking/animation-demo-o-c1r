/** Resume an interrupted job: npm run resume -- <jobId>   (no id = the most recent unfinished job) */
import "./_env";
import { prisma } from "../src/lib/db";
import { prepareResume, runJob } from "../src/lib/jobs/runner";

async function main() {
  const id =
    process.argv.slice(2).find((a) => !a.startsWith("--")) ??
    (await prisma.collectionJob.findFirst({ where: { status: { in: ["RUNNING", "QUEUED", "FAILED"] } }, orderBy: { createdAt: "desc" } }))?.id;
  if (!id) return console.log("No unfinished job to resume.");
  await prepareResume(id);
  console.log(`Resuming job ${id}`);
  await runJob(id);
  const j = await prisma.collectionJob.findUniqueOrThrow({ where: { id } });
  console.log(`Status ${j.status} · found ${j.found} · new ${j.created} · merged ${j.merged}`);
}
main().finally(() => prisma.$disconnect());
