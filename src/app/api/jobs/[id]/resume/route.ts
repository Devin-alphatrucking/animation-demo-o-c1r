import { isRunningHere, prepareResume, startJobInBackground } from "@/lib/jobs/runner";

export async function POST(_req: Request, ctx: RouteContext<"/api/jobs/[id]/resume">) {
  const { id } = await ctx.params;
  if (isRunningHere(id)) return Response.json({ ok: true, alreadyRunning: true });
  await prepareResume(id);
  startJobInBackground(id);
  return Response.json({ ok: true });
}
