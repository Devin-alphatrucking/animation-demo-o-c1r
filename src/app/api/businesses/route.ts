import type { NextRequest } from "next/server";
import { filtersFromParams, listBusinesses } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const page = Math.max(1, Number(p.get("page")) || 1);
  const size = Math.min(500, Math.max(1, Number(p.get("pageSize")) || 50));
  return Response.json(await listBusinesses(filtersFromParams(p), page, size));
}
