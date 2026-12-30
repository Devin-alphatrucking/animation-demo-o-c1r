import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Card, SourceBadges } from "@/components/ui";
import { CATEGORY_BY_ID } from "@/lib/config/categories";
import { prisma } from "@/lib/db";
import { formatPhone, parseJsonArray } from "@/lib/normalize";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[11rem_1fr] gap-3 py-1.5 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-slate-900">{children ?? <span className="text-slate-400">not listed by any source</span>}</dd>
    </div>
  );
}

const ext = (href: string | null, text?: string) =>
  href ? (
    <a href={href} target="_blank" rel="noreferrer" className="break-all text-blue-700 hover:underline">
      {text ?? href}
    </a>
  ) : null;

export default async function BusinessDetail({ params }: PageProps<"/businesses/[id]">) {
  const { id } = await params;
  const b = await prisma.business.findUnique({
    where: { id },
    include: { categories: true, records: { include: { snapshots: { orderBy: { collectedAt: "desc" } } }, orderBy: { source: "asc" } } },
  });
  if (!b) notFound();
  const phones = [b.primaryPhone, ...parseJsonArray(b.alternatePhones)].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      <div>
        <Link href="/businesses" className="text-sm text-blue-700 hover:underline">
          ← Businesses
        </Link>
        <h1 className="mt-2 text-xl font-semibold text-slate-900">{b.name}</h1>
        <div className="mt-1">
          <SourceBadges sources={parseJsonArray(b.sources)} />
        </div>
      </div>
      <Card title="Merged business record">
        <dl className="divide-y divide-slate-100">
          <Row label="Primary category">{b.primaryCategory ? CATEGORY_BY_ID.get(b.primaryCategory)?.label : null}</Row>
          <Row label="All categories">{b.categories.map((c) => CATEGORY_BY_ID.get(c.category)?.label ?? c.category).join(", ") || null}</Row>
          <Row label="Owner / contact person">{b.ownerName}</Row>
          <Row label="Phones">{phones.length ? phones.map(formatPhone).join(" · ") : null}</Row>
          <Row label="WhatsApp (as listed)">{b.whatsapp ? formatPhone(b.whatsapp) : null}</Row>
          <Row label="Address">{b.address}</Row>
          <Row label="Area">{b.area}</Row>
          <Row label="Searched in">{parseJsonArray(b.queriedAreas).join(", ") || null}</Row>
          <Row label="Website">{ext(b.website)}</Row>
          <Row label="Google Maps">{ext(b.googleMapsUrl, "Open listing")}</Row>
          <Row label="Justdial">{ext(b.justdialUrl, "Open listing")}</Row>
          <Row label="Google rating">{b.googleRating != null ? `${b.googleRating} (${b.googleReviewCount ?? 0} reviews)` : null}</Row>
          <Row label="Justdial rating">{b.justdialRating != null ? `${b.justdialRating} (${b.justdialReviewCount ?? 0} ratings)` : null}</Row>
          <Row label="Coordinates">{b.latitude != null ? `${b.latitude}, ${b.longitude}` : null}</Row>
          <Row label="First / last collected">{`${b.firstSeenAt.toLocaleDateString("en-IN")} / ${b.lastSeenAt.toLocaleDateString("en-IN")}`}</Row>
        </dl>
      </Card>
      <Card title={`Original source records (${b.records.length})`}>
        <div className="space-y-4">
          {b.records.map((r) => (
            <details key={r.id} className="rounded-md border border-slate-200 p-3">
              <summary className="cursor-pointer text-sm">
                <span className="font-medium">{r.source}</span>
                {r.sourceName && r.sourceName !== r.source && <span className="text-slate-500"> · {r.sourceName}</span>} · {r.name}
                <span className="text-slate-500"> · matched: {r.matchReason ?? "—"}</span>
              </summary>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <div>
                  <h3 className="mb-1 text-xs font-semibold uppercase text-slate-500">Collection history</h3>
                  <ul className="text-xs text-slate-700">
                    {r.snapshots.map((s) => (
                      <li key={s.id}>
                        {s.collectedAt.toLocaleString("en-IN")}
                        {s.rating != null && ` · rating ${s.rating} (${s.reviewCount ?? 0})`}
                      </li>
                    ))}
                    {!r.snapshots.length && <li>—</li>}
                  </ul>
                  {r.listingUrl && <div className="mt-2 text-xs">{ext(r.listingUrl)}</div>}
                </div>
                <pre className="max-h-64 overflow-auto rounded bg-slate-50 p-2 text-xs">{JSON.stringify(JSON.parse(r.rawJson), null, 2)}</pre>
              </div>
            </details>
          ))}
        </div>
      </Card>
    </div>
  );
}
