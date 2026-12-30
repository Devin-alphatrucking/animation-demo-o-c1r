import Link from "next/link";
import { BarList, Card, StatTile } from "@/components/ui";
import { AREA_BY_NAME } from "@/lib/config/areas";
import { CATEGORY_BY_ID } from "@/lib/config/categories";
import { prisma } from "@/lib/db";
import { dashboardStats } from "@/lib/queries";

export default async function Overview() {
  const s = await dashboardStats();
  const recentJobs = await prisma.collectionJob.findMany({ orderBy: { createdAt: "desc" }, take: 5 });
  const pct = (n: number) => (s.unique ? `${Math.round((n / s.unique) * 100)}% of unique` : undefined);

  if (!s.unique && !recentJobs.length) {
    return (
      <Card title="No data yet">
        <p className="text-sm text-slate-600">
          Nothing has been collected. Add your Google Places API key to <code>.env</code>, then start a job on{" "}
          <Link className="text-blue-700 underline" href="/collect">
            Collect &amp; Import
          </Link>{" "}
          — or import a Justdial / directory CSV there.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Total listing records" value={s.records} hint="All source records (Google, Justdial, imports)" />
        <StatTile label="Unique businesses" value={s.unique} hint="After duplicate detection" />
        <StatTile label="Duplicates merged" value={s.duplicatesMerged} hint={`${s.possibleDup} possible duplicates to review`} />
        <StatTile label="Found on Google and Justdial" value={s.bothSources} />
        <StatTile label="Google Maps records" value={s.google} />
        <StatTile label="Justdial records" value={s.justdial} />
        <StatTile label="With phone number" value={s.withPhone} hint={pct(s.withPhone)} />
        <StatTile label="Without phone number" value={s.withoutPhone} hint={pct(s.withoutPhone)} />
        <StatTile label="With website" value={s.withWebsite} hint={pct(s.withWebsite)} />
        <StatTile label="With WhatsApp listed" value={s.withWhatsapp} hint={pct(s.withWhatsapp)} />
        <StatTile label="Other imports" value={s.imported} />
        <StatTile label="Possible duplicates" value={s.possibleDup} hint="Review on Duplicates" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Businesses by area">
          <BarList
            items={s.areas.map((a) => {
              const id = a.area ? AREA_BY_NAME.get(a.area.toLowerCase())?.id : "unknown";
              return { label: a.area ?? "Area not stated in address", value: a.count, href: `/businesses?area=${id ?? ""}` };
            })}
          />
        </Card>
        <Card title="Businesses by category">
          <p className="mb-3 text-xs text-slate-500">A business can be in more than one category.</p>
          <BarList
            items={s.categories.map((c) => ({
              label: CATEGORY_BY_ID.get(c.category)?.label ?? c.category,
              value: c.count,
              href: `/businesses?category=${c.category}`,
            }))}
          />
        </Card>
      </div>

      <Card title="Recent jobs" actions={<Link className="text-sm text-blue-700 hover:underline" href="/collect">All jobs</Link>}>
        <ul className="divide-y divide-slate-100 text-sm">
          {recentJobs.map((j) => (
            <li key={j.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span className="text-slate-700">
                {j.createdAt.toLocaleString("en-IN")} · {JSON.parse(j.sources).join(", ")}
              </span>
              <span className="tabular-nums text-slate-600">
                {j.status.toLowerCase()} · {j.found} found · {j.created} new · {j.merged} merged
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
