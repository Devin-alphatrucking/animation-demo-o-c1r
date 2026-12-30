import Link from "next/link";
import { Card, SourceBadges } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatPhone, parseJsonArray } from "@/lib/normalize";
import { dismissPair, mergePair } from "./actions";

export default async function Duplicates() {
  const pairs = await prisma.possibleDuplicate.findMany({ where: { status: "OPEN" }, orderBy: { score: "desc" }, take: 100 });
  const ids = pairs.flatMap((p) => [p.businessAId, p.businessBId]);
  const businesses = new Map((await prisma.business.findMany({ where: { id: { in: ids } } })).map((b) => [b.id, b]));
  const live = pairs.filter((p) => businesses.has(p.businessAId) && businesses.has(p.businessBId));

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Records that look alike but were not certain enough to merge automatically (for example a shared phone with a different
        name, or two separate Google listings). Merging keeps every original source record.
      </p>
      {!live.length && <Card>No possible duplicates to review.</Card>}
      {live.map((p) => {
        const sides = [businesses.get(p.businessAId)!, businesses.get(p.businessBId)!];
        return (
          <Card key={p.id} title={`Score ${p.score} — ${p.reasons}`}>
            <div className="grid gap-4 md:grid-cols-2">
              {sides.map((b) => (
                <div key={b.id} className="rounded-md border border-slate-200 p-3 text-sm">
                  <Link href={`/businesses/${b.id}`} className="font-medium text-slate-900 hover:underline">
                    {b.name}
                  </Link>
                  <div className="text-slate-600">{b.address ?? "no address"}</div>
                  <div className="tabular-nums text-slate-600">
                    {[b.primaryPhone, ...parseJsonArray(b.alternatePhones)].filter(Boolean).map((x) => formatPhone(x)).join(" · ") || "no phone"}
                  </div>
                  <div className="mt-1">
                    <SourceBadges sources={parseJsonArray(b.sources)} />
                  </div>
                  <form action={mergePair} className="mt-2">
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="keep" value={b.id} />
                    <button className="rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white">Merge, keep this name</button>
                  </form>
                </div>
              ))}
            </div>
            <form action={dismissPair} className="mt-3">
              <input type="hidden" name="id" value={p.id} />
              <button className="rounded-md border border-slate-300 px-3 py-1 text-xs">Not duplicates</button>
            </form>
          </Card>
        );
      })}
    </div>
  );
}
