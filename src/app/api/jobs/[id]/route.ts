import { prisma } from "@/lib/db";
import { isRunningHere } from "@/lib/jobs/runner";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/jobs/[id]">) {
  const { id } = await ctx.params;
  const job = await prisma.collectionJob.findUnique({
    where: { id },
    include: {
      tasks: { orderBy: { id: "asc" } },
      logs: { orderBy: { createdAt: "desc" }, take: 200 },
    },
  });
  if (!job) return Response.json({ error: "not found" }, { status: 404 });
  return Response.json({ ...job, runningHere: isRunningHere(id) });
}
