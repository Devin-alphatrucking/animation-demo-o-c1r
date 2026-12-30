import { Card } from "@/components/ui";
import { prisma } from "@/lib/db";
import { EXPORT_SETS, type ExportSet } from "@/lib/export";
import { buildWhere } from "@/lib/queries";

function ExportTable({ rows }: { rows: { s: ExportSet; n: number }[] }) {
  return (
    <table className="w-full text-sm">
      <tbody className="divide-y divide-slate-100">
        {rows.map(({ s, n }) => (
          <tr key={s.id}>
            <td className="py-2 text-slate-800">{s.label}</td>
            <td className="py-2 text-right tabular-nums text-slate-600">{n.toLocaleString("en-IN")}</td>
            <td className="py-2 pl-6 text-right">
              <a className="text-blue-700 hover:underline" href={`/api/export?set=${s.id}&format=xlsx`}>Excel</a>
              <span className="mx-2 text-slate-300">|</span>
              <a className="text-blue-700 hover:underline" href={`/api/export?set=${s.id}&format=csv`}>CSV</a>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function Exports() {
  const counts = await Promise.all(EXPORT_SETS.map((s) => prisma.business.count({ where: buildWhere(s.filters) })));
  const link = "text-blue-700 hover:underline";
  const group = (prefix: string) => EXPORT_SETS.map((s, i) => ({ s, n: counts[i] })).filter(({ s }) => (prefix === "all" ? s.id === "all" : s.id.startsWith(prefix)));


  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <Card title="Ahmedabad">
          <ExportTable rows={group("all")} />
        </Card>
        <Card title="Priority areas">
          <ExportTable rows={group("area-")} />
          <p className="mt-3 text-xs text-slate-500">
            A business is in an area only when its address names that area. Use Businesses → “Area not stated” to see the rest.
          </p>
        </Card>
      </div>
      <Card
        title="By category"
        actions={
          <a className={`${link} text-sm`} href="/api/export?set=category-workbook">
            One workbook, a sheet per category
          </a>
        }
      >
        <ExportTable rows={group("category-")} />
      </Card>
      <p className="text-xs text-slate-500 lg:col-span-2">
        Any filtered list on the Businesses page can be exported too. <code>npm run export</code> writes all of these files to
        the <code>exports/</code> folder.
      </p>
    </div>
  );
}
