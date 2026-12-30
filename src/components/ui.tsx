import type { ReactNode } from "react";

export function Card({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white">
      {(title || actions) && (
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          {title && <h2 className="text-sm font-semibold text-slate-800">{title}</h2>}
          {actions}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function StatTile({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
        {typeof value === "number" ? value.toLocaleString("en-IN") : value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

/** Ranked horizontal bars, one hue, value printed beside each bar, native hover title. */
export function BarList({ items, empty = "No data yet" }: { items: { label: string; value: number; href?: string }[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-slate-500">{empty}</p>;
  const max = Math.max(...items.map((i) => i.value), 1);
  return (
    <ul className="space-y-1.5" role="table" aria-label="Counts">
      {items.map((i) => {
        const label = i.href ? (
          <a href={i.href} className="hover:underline">
            {i.label}
          </a>
        ) : (
          i.label
        );
        return (
          <li key={i.label} role="row" className="grid grid-cols-[minmax(8rem,14rem)_1fr_3.5rem] items-center gap-3 text-sm" title={`${i.label}: ${i.value}`}>
            <span role="cell" className="truncate text-slate-700">
              {label}
            </span>
            <span role="cell" className="h-3 rounded-r bg-slate-50">
              <span className="block h-3 rounded-r bg-series" style={{ width: `${Math.max((i.value / max) * 100, 1)}%` }} />
            </span>
            <span role="cell" className="text-right tabular-nums text-slate-900">
              {i.value.toLocaleString("en-IN")}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function Badge({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "green" | "amber" | "red" | "blue" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-green-50 text-green-800 ring-green-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    red: "bg-red-50 text-red-800 ring-red-200",
    blue: "bg-blue-50 text-blue-800 ring-blue-200",
  };
  return <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium ring-1 ring-inset ring-transparent ${tones[tone]}`}>{children}</span>;
}

const SOURCE_TONE: Record<string, "blue" | "amber" | "slate" | "green"> = { GOOGLE: "blue", JUSTDIAL: "amber", IMPORT: "slate", WEBSITE: "green" };
const SOURCE_LABEL: Record<string, string> = { GOOGLE: "Google", JUSTDIAL: "Justdial", IMPORT: "Import", WEBSITE: "Website" };

export function SourceBadges({ sources }: { sources: string[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {sources.map((s) => (
        <Badge key={s} tone={SOURCE_TONE[s] ?? "slate"}>
          {SOURCE_LABEL[s] ?? s}
        </Badge>
      ))}
    </span>
  );
}

const STATUS_TONE: Record<string, "slate" | "green" | "amber" | "red" | "blue"> = {
  QUEUED: "slate", PENDING: "slate", RUNNING: "blue", COMPLETED: "green", DONE: "green",
  FAILED: "red", BLOCKED: "red", CANCELLED: "amber", SKIPPED: "amber",
};
export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONE[status] ?? "slate"}>{status.toLowerCase()}</Badge>;
}
