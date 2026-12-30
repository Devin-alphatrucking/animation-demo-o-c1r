"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Card, StatusBadge } from "@/components/ui";

type Area = { id: string; name: string; zone: string; priority: boolean };
type Cat = { id: string; label: string };
type Job = {
  id: string;
  status: string;
  areas: string;
  categories: string;
  sources: string;
  found: number;
  created: number;
  merged: number;
  rejected: number;
  errors: number;
  createdAt: string;
  _count: { tasks: number };
  taskCounts: Record<string, number>;
};
type JobDetail = Job & {
  runningHere: boolean;
  tasks: { id: string; source: string; area: string; category: string; status: string; collected: number; pages: number; attempts: number; error: string | null }[];
  logs: { id: string; level: string; message: string; createdAt: string }[];
};

const btn = "rounded-md px-3 py-1.5 text-sm font-medium";
const ZONES = ["west", "north", "central", "east", "south", "industrial"];

export default function CollectClient({
  areas,
  categories,
  sourceStatus,
}: {
  areas: Area[];
  categories: Cat[];
  sourceStatus: Record<"GOOGLE" | "JUSTDIAL", string | null>;
}) {
  const [cityWide, setCityWide] = useState(false);
  const [selAreas, setSelAreas] = useState<string[]>(areas.filter((a) => a.priority).map((a) => a.id));
  const [selCats, setSelCats] = useState<string[]>(categories.map((c) => c.id));
  const [sources, setSources] = useState<string[]>(sourceStatus.GOOGLE ? [] : ["GOOGLE"]);
  const [limit, setLimit] = useState(60);
  const [maxTotal, setMaxTotal] = useState<string>("");
  const [enrich, setEnrich] = useState(true);
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<JobDetail | null>(null);

  const loadJobs = useCallback(async () => {
    const r = await fetch("/api/jobs", { cache: "no-store" });
    if (r.ok) setJobs(await r.json());
  }, []);
  const loadDetail = useCallback(async (id: string) => {
    const r = await fetch(`/api/jobs/${id}`, { cache: "no-store" });
    if (r.ok) setDetail(await r.json());
  }, []);

  // Poll from timer callbacks: the first tick fires immediately, then every 3 s.
  useEffect(() => {
    const tick = () => {
      void loadJobs();
      if (selected) void loadDetail(selected);
    };
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 3000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [loadJobs, loadDetail, selected]);

  const taskCount = (cityWide ? 1 : selAreas.length) * selCats.length * sources.length;

  async function start() {
    setMsg(null);
    const r = await fetch("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        areas: cityWide ? ["ahmedabad"] : selAreas,
        categories: selCats,
        sources,
        limitPerTask: limit,
        maxTotal: maxTotal ? Number(maxTotal) : null,
        enrichWebsites: enrich,
      }),
    });
    const j = await r.json();
    if (!r.ok) return setMsg({ tone: "err", text: j.error });
    setMsg({ tone: "ok", text: `Job started with ${j.tasks} tasks.` });
    setSelected(j.id);
    void loadJobs();
  }

  async function act(id: string, action: "resume" | "cancel") {
    await fetch(`/api/jobs/${id}/${action}`, { method: "POST" });
    void loadJobs();
    void loadDetail(id);
  }

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const areaName = useMemo(() => new Map([...areas.map((a) => [a.id, a.name] as const), ["ahmedabad", "All Ahmedabad (city-wide)"]]), [areas]);
  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.label])), [categories]);

  return (
    <div className="space-y-6">
      <Card title="New collection job">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
              <span className="font-medium text-slate-800">Areas</span>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={cityWide} onChange={(e) => setCityWide(e.target.checked)} />
                Entire Ahmedabad in one search (fast, max 60 per query)
              </label>
            </div>
            {!cityWide && (
              <>
                <div className="mb-2 flex flex-wrap gap-2 text-xs">
                  <button type="button" className="text-blue-700 hover:underline" onClick={() => setSelAreas(areas.filter((a) => a.priority).map((a) => a.id))}>
                    Priority areas
                  </button>
                  <button type="button" className="text-blue-700 hover:underline" onClick={() => setSelAreas(areas.map((a) => a.id))}>
                    All {areas.length} areas
                  </button>
                  <button type="button" className="text-blue-700 hover:underline" onClick={() => setSelAreas([])}>
                    None
                  </button>
                </div>
                <div className="max-h-64 space-y-3 overflow-y-auto rounded-md border border-slate-200 p-3">
                  <AreaGroup title="Priority" items={areas.filter((a) => a.priority)} sel={selAreas} onToggle={(id) => toggle(selAreas, setSelAreas, id)} />
                  {ZONES.map((z) => (
                    <AreaGroup key={z} title={z} items={areas.filter((a) => !a.priority && a.zone === z)} sel={selAreas} onToggle={(id) => toggle(selAreas, setSelAreas, id)} />
                  ))}
                </div>
              </>
            )}
            <div className="mt-4 mb-2 flex items-center gap-3 text-sm">
              <span className="font-medium text-slate-800">Categories</span>
              <button type="button" className="text-xs text-blue-700 hover:underline" onClick={() => setSelCats(categories.map((c) => c.id))}>
                All
              </button>
              <button type="button" className="text-xs text-blue-700 hover:underline" onClick={() => setSelCats([])}>
                None
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {categories.map((c) => (
                <label key={c.id} className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" checked={selCats.includes(c.id)} onChange={() => toggle(selCats, setSelCats, c.id)} />
                  {c.label}
                </label>
              ))}
            </div>
          </div>
          <div className="space-y-4 text-sm">
            <div>
              <div className="mb-1 font-medium text-slate-800">Sources</div>
              {(["GOOGLE", "JUSTDIAL"] as const).map((s) => (
                <div key={s} className="mb-1">
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={sources.includes(s)} disabled={!!sourceStatus[s]} onChange={() => toggle(sources, setSources, s)} />
                    {s === "GOOGLE" ? "Google Maps (Places API)" : "Justdial (live)"}
                  </label>
                  {sourceStatus[s] && <p className="ml-5 text-xs text-amber-700">{sourceStatus[s]}</p>}
                </div>
              ))}
            </div>
            <label className="block">
              <span className="font-medium text-slate-800">Limit per area × category</span>
              <input type="number" min={1} max={200} value={limit} onChange={(e) => setLimit(Number(e.target.value))} className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1" />
            </label>
            <label className="block">
              <span className="font-medium text-slate-800">Stop after (total, optional)</span>
              <input type="number" min={1} value={maxTotal} onChange={(e) => setMaxTotal(e.target.value)} placeholder="no limit" className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1" />
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={enrich} onChange={(e) => setEnrich(e.target.checked)} />
              Read phone / WhatsApp from business websites
            </label>
            <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600">
              {taskCount} search tasks. Google bills each page of results (up to 3 pages per query); see the README for costs.
            </div>
            <button
              className={`${btn} w-full bg-slate-900 text-white disabled:opacity-40`}
              disabled={!taskCount}
              onClick={start}
            >
              Start collection
            </button>
            {msg && <p className={msg.tone === "ok" ? "text-green-700" : "text-red-700"}>{msg.text}</p>}
          </div>
        </div>
      </Card>

      <ImportCard onDone={loadJobs} />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Card title="Jobs">
            <ul className="divide-y divide-slate-100">
              {jobs.map((j) => {
                const total = j._count.tasks;
                const finished = total - (j.taskCounts.PENDING ?? 0) - (j.taskCounts.RUNNING ?? 0);
                return (
                  <li key={j.id}>
                    <button className={`w-full py-2 text-left text-sm ${selected === j.id ? "bg-slate-50" : ""}`} onClick={() => setSelected(j.id)}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-700">{new Date(j.createdAt).toLocaleString("en-IN")}</span>
                        <StatusBadge status={j.status} />
                      </div>
                      <div className="text-xs text-slate-500">
                        {JSON.parse(j.sources).join(", ")} · {total ? `${finished}/${total} tasks · ` : "import · "}
                        {j.found} found · {j.created} new · {j.merged} merged{j.errors ? ` · ${j.errors} errors` : ""}
                      </div>
                      {total > 0 && (
                        <div className="mt-1 h-1.5 rounded bg-slate-100">
                          <div className="h-1.5 rounded bg-series" style={{ width: `${(finished / total) * 100}%` }} />
                        </div>
                      )}
                    </button>
                  </li>
                );
              })}
              {!jobs.length && <li className="py-2 text-sm text-slate-500">No jobs yet.</li>}
            </ul>
          </Card>
        </div>
        <div className="lg:col-span-3">
          {detail ? (
            <Card
              title={`Job ${detail.id.slice(-6)}`}
              actions={
                <div className="flex gap-2">
                  {(detail.status === "RUNNING" || detail.status === "QUEUED") && (
                    <button className={`${btn} border border-slate-300`} onClick={() => act(detail.id, "cancel")}>
                      Cancel
                    </button>
                  )}
                  {(detail.status === "FAILED" || detail.status === "CANCELLED" || ((detail.status === "RUNNING" || detail.status === "QUEUED") && !detail.runningHere)) && (
                    <button className={`${btn} bg-slate-900 text-white`} onClick={() => act(detail.id, "resume")}>
                      Resume
                    </button>
                  )}
                </div>
              }
            >
              {detail.status === "RUNNING" && !detail.runningHere && (
                <p className="mb-3 rounded bg-amber-50 p-2 text-xs text-amber-800">
                  This job is marked running but not by this server process (it may run from the CLI, or was interrupted). Resume continues from the last saved page.
                </p>
              )}
              <div className="max-h-72 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="text-left text-slate-500">
                    <tr>
                      <th className="py-1">Source</th>
                      <th>Area</th>
                      <th>Category</th>
                      <th>Status</th>
                      <th className="text-right">Results</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detail.tasks.map((t) => (
                      <tr key={t.id} title={t.error ?? ""}>
                        <td className="py-1">{t.source}</td>
                        <td>{t.area === "-" ? "—" : areaName.get(t.area) ?? t.area}</td>
                        <td>{t.category === "-" ? "website enrichment" : catName.get(t.category) ?? t.category}</td>
                        <td>
                          <StatusBadge status={t.status} />
                          {t.error && <div className="max-w-[16rem] truncate text-red-700">{t.error}</div>}
                        </td>
                        <td className="text-right tabular-nums">{t.collected}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h3 className="mt-4 mb-1 text-xs font-semibold uppercase text-slate-500">Log</h3>
              <ul className="max-h-72 overflow-y-auto rounded bg-slate-50 p-2 font-mono text-xs">
                {detail.logs.map((l) => (
                  <li key={l.id} className={l.level === "error" ? "text-red-700" : l.level === "warn" ? "text-amber-700" : "text-slate-700"}>
                    {new Date(l.createdAt).toLocaleTimeString("en-IN")} {l.message}
                  </li>
                ))}
              </ul>
            </Card>
          ) : (
            <Card title="Job details">
              <p className="text-sm text-slate-500">Select a job to see its tasks and log.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function AreaGroup({ title, items, sel, onToggle }: { title: string; items: Area[]; sel: string[]; onToggle: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase text-slate-500">{title}</div>
      <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 md:grid-cols-4">
        {items.map((a) => (
          <label key={a.id} className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={sel.includes(a.id)} onChange={() => onToggle(a.id)} />
            {a.name}
          </label>
        ))}
      </div>
    </div>
  );
}

function ImportCard({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    const r = await fetch("/api/import", { method: "POST", body: new FormData(e.currentTarget) });
    const j = await r.json();
    setBusy(false);
    setResult(
      r.ok
        ? `${j.rows} rows · ${j.created} new · ${j.merged} merged/updated · ${j.rejected} rejected${Object.keys(j.rejectedReasons).length ? ` (${Object.entries(j.rejectedReasons).map(([k, v]) => `${k}: ${v}`).join(", ")})` : ""} · ${j.skipped.length} skipped · columns: ${j.mappedColumns.join(", ")}`
        : `Error: ${j.error}`,
    );
    onDone();
  }
  return (
    <Card title="Import listings (Justdial data or another permitted directory)">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3 text-sm">
        <label>
          <span className="block text-slate-600">Source</span>
          <select name="source" className="mt-1 rounded-md border border-slate-300 px-2 py-1.5">
            <option value="JUSTDIAL">Justdial</option>
            <option value="IMPORT">Other directory</option>
          </select>
        </label>
        <label>
          <span className="block text-slate-600">Directory name (for other)</span>
          <input name="sourceName" placeholder="e.g. IndiaMART" className="mt-1 rounded-md border border-slate-300 px-2 py-1.5" />
        </label>
        <label>
          <span className="block text-slate-600">CSV or JSON file</span>
          <input name="file" type="file" accept=".csv,.json" required className="mt-1 text-sm" />
        </label>
        <button disabled={busy} className={`${btn} bg-slate-900 text-white disabled:opacity-40`}>
          {busy ? "Importing…" : "Import"}
        </button>
      </form>
      <p className="mt-2 text-xs text-slate-500">
        Recognised columns: Name, Phone/Mobile, Alternate Phone, WhatsApp, Owner/Contact Person, Address, Area/Locality, Category, Rating, Reviews/Votes, URL, Website, Latitude, Longitude. Only use data you are allowed to use.
      </p>
      {result && <p className="mt-2 text-sm text-slate-800">{result}</p>}
    </Card>
  );
}
