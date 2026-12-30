import { cancelJob } from "@/lib/jobs/runner";

export async function POST(_req: Request, ctx: RouteContext<"/api/jobs/[id]/cancel">) {
  const { id } = await ctx.params;
  await cancelJob(id);
  return Response.json({ ok: true });
}
