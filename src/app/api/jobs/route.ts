import { z } from "zod";
import { prisma } from "@/lib/db";
import { createJob, startJobInBackground } from "@/lib/jobs/runner";

export const dynamic = "force-dynamic";

export async function GET() {
  const jobs = await prisma.collectionJob.findMany({
    orderBy: { createdAt: "desc" },
    take: 30,
    include: { _count: { select: { tasks: true } } },
  });
  const progress = await prisma.jobTask.groupBy({
    by: ["jobId", "status"],
    where: { jobId: { in: jobs.map((j) => j.id) } },
    _count: true,
  });
  return Response.json(
    jobs.map((j) => ({
      ...j,
      taskCounts: Object.fromEntries(progress.filter((p) => p.jobId === j.id).map((p) => [p.status, p._count])),
    })),
  );
}

const Body = z.object({
  areas: z.array(z.string()).min(1),
  categories: z.array(z.string()).min(1),
  sources: z.array(z.enum(["GOOGLE", "JUSTDIAL"])).min(1),
  limitPerTask: z.number().int().min(1).max(200).default(60),
  maxTotal: z.number().int().positive().nullable().optional(),
  enrichWebsites: z.boolean().default(true),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  try {
    const job = await createJob(parsed.data);
    startJobInBackground(job.id);
    return Response.json({ id: job.id, tasks: job.tasks.length }, { status: 201 });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
