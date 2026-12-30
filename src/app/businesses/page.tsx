import Link from "next/link";
import { Card, SourceBadges } from "@/components/ui";
import { AREAS, PRIORITY_AREAS } from "@/lib/config/areas";
import { CATEGORIES, CATEGORY_BY_ID } from "@/lib/config/categories";
import { formatPhone, parseJsonArray } from "@/lib/normalize";
import { filtersFromParams, listBusinesses } from "@/lib/queries";

const input = "rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm";

export default async function Businesses({ searchParams }: PageProps<"/businesses">) {
  const sp = await searchParams;
  const f = filtersFromParams(sp);
  const page = Math.max(1, Number(sp.page) || 1);
  const { total, rows, pageSize } = await listBusinesses(f, page, 50);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const pageHref = (p: number) => `/businesses?${new URLSearchParams({ ...Object.fromEntries(qs), page: String(p) })}`;

  return (
    <div className="space-y-4">
      <Card>
        <form className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-8" method="get">
          <input name="q" defaultValue={f.q} placeholder="Business name" className={`${input} col-span-2`} />
          <input name="phone" defaultValue={f.phone} placeholder="Contact number" className={input} />
          <select name="area" defaultValue={f.area ?? ""} className={input}>
            <option value="">All areas</option>
            <optgroup label="Priority">
              {PRIORITY_AREAS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </optgroup>
            <optgroup label="Other areas">
              {AREAS.filter((a) => !a.priority).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </optgroup>
            <option value="unknown">Area not stated</option>
          </select>
          <select name="category" defaultValue={f.category ?? ""} className={input}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <select name="source" defaultValue={f.source ?? ""} className={input}>
            <option value="">All sources</option>
            <option value="GOOGLE">Google Maps</option>
            <option value="JUSTDIAL">Justdial</option>
            <option value="BOTH">Google + Justdial</option>
            <option value="IMPORT">Other imports</option>
            <option value="WEBSITE">Website-enriched</option>
          </select>
          <select name="hasWebsite" defaultValue={f.hasWebsite ?? ""} className={input}>
            <option value="">Website: any</option>
            <option value="yes">Has website</option>
            <option value="no">No website</option>
          </select>
          <select name="hasPhone" defaultValue={f.hasPhone ?? ""} className={input}>
            <option value="">Phone: any</option>
            <option value="yes">Has phone</option>
            <option value="no">No phone</option>
          </select>
          <div className="col-span-2 flex gap-2 md:col-span-4 lg:col-span-8">
            <button className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white">Apply filters</button>
            <Link href="/businesses" className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100">
              Clear
            </Link>
            <span className="ml-auto flex items-center gap-2 text-sm">
              <span className="text-slate-500">Export these {total.toLocaleString("en-IN")}:</span>
              <a className="text-blue-700 hover:underline" href={`/api/export?format=csv&${qs}`}>CSV</a>
              <a className="text-blue-700 hover:underline" href={`/api/export?format=xlsx&${qs}`}>Excel</a>
            </span>
          </div>
        </form>
      </Card>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">Business</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Phone</th>
              <th className="px-3 py-2">Area</th>
              <th className="px-3 py-2">Rating</th>
              <th className="px-3 py-2">Website</th>
              <th className="px-3 py-2">Sources</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((b) => {
              const alt = parseJsonArray(b.alternatePhones);
              return (
                <tr key={b.id} className="align-top hover:bg-slate-50">
                  <td className="px-3 py-2">
                    <Link href={`/businesses/${b.id}`} className="font-medium text-slate-900 hover:underline">
                      {b.name}
                    </Link>
                    <div className="max-w-md truncate text-xs text-slate-500" title={b.address ?? ""}>
                      {b.address ?? "—"}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-slate-700">{b.primaryCategory ? CATEGORY_BY_ID.get(b.primaryCategory)?.label : "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-700">
                    {b.primaryPhone ? formatPhone(b.primaryPhone) : <span className="text-slate-400">none listed</span>}
                    {alt.length > 0 && <div className="text-xs text-slate-500">+{alt.length} more</div>}
                  </td>
                  <td className="px-3 py-2 text-slate-700">{b.area ?? <span className="text-slate-400">not stated</span>}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs tabular-nums text-slate-700">
                    {b.googleRating != null && <div>G {b.googleRating} ({b.googleReviewCount ?? 0})</div>}
                    {b.justdialRating != null && <div>JD {b.justdialRating} ({b.justdialReviewCount ?? 0})</div>}
                  </td>
                  <td className="max-w-[12rem] truncate px-3 py-2">
                    {b.website ? (
                      <a href={b.website} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
                        {b.websiteDomain ?? b.website}
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <SourceBadges sources={parseJsonArray(b.sources)} />
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-slate-500">
                  No businesses match these filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>
          {total.toLocaleString("en-IN")} businesses · page {page} of {pages}
        </span>
        <span className="flex gap-2">
          {page > 1 && <Link className="rounded-md border border-slate-300 bg-white px-3 py-1" href={pageHref(page - 1)}>Previous</Link>}
          {page < pages && <Link className="rounded-md border border-slate-300 bg-white px-3 py-1" href={pageHref(page + 1)}>Next</Link>}
        </span>
      </div>
    </div>
  );
}
