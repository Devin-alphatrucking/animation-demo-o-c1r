# Ahmedabad RO / Water Purifier Lead System — Architecture & Plan

## 1. Goals and ground rules

- Collect **real** RO / water-purifier / water-treatment businesses in Ahmedabad (priority: Bopal, South Bopal, Ambli, Ghuma).
- Combine sources into one deduplicated database, keep every original source record and its collection history.
- **Never invent data.** A field is filled only when a source states it. Area is set only when the address names a known locality; otherwise it stays empty and the *queried* area is recorded separately.
- **Respect source terms.** Official API for Google; robots.txt + rate limits for any web fetch; a CAPTCHA, 403 or "access denied" page stops that source for the job. There is no CAPTCHA solving, proxy rotation, header spoofing or login automation.
- No fake records in the production database. Tests use their own throw-away SQLite file.

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| App + dashboard | Next.js 16 (App Router) + Tailwind 4 | One process serves UI, API and the job runner |
| Language | TypeScript (strict) | |
| DB | Prisma 6 + SQLite (`prisma/dev.db`) | Zero setup; switch `provider` to `postgresql` for multi-user use |
| Exports | `exceljs` (XLSX) + built-in CSV writer | |
| Parsing | `cheerio` (HTML), `libphonenumber-js` (phones), `robots-parser` | |
| CLI | `tsx` scripts in `scripts/` | Collect, resume, import, export without the UI |
| Tests | `vitest` | |

## 3. Module layout

```
src/lib/
  config/areas.ts         Ahmedabad localities (priority flag, zone), city bounding box
  config/categories.ts    10 business categories: search queries + keyword classifier
  normalize/              phone (E.164), name, address, website domain, area detection
  collectors/
    types.ts              Collector interface + RawBusinessRecord
    google-places.ts      Google Places API (New) Text Search, paginated (max 60/query)
    justdial.ts           (a) file import  (b) opt-in robots-compliant live fetch
    website.ts            Enrich from a business's own website (tel:, wa.me, JSON-LD)
    csv-import.ts         Generic import for other permitted directories / exports
    http.ts               Polite fetch: robots.txt, per-host rate limit, block detection
  dedup/
    similarity.ts         Token + bigram name similarity, address similarity, distance
    matcher.ts            Finds candidate businesses and scores them
  ingest.ts               Store source record → match → merge or create → rebuild canonical
  canonical.ts            Rebuild a Business from all its source records (precedence rules)
  jobs/runner.ts          Job/task state machine with checkpoints, retries, resume, cancel
  export.ts               CSV / XLSX builders + predefined export sets
  queries.ts              Filtered business queries + dashboard statistics
scripts/                  collect.ts, resume.ts, import.ts, export.ts, enrich.ts
src/app/                  Dashboard pages + /api routes
```

## 4. Data model (Prisma)

- **Business** — the unique, merged lead. Canonical fields (name, category, phones, WhatsApp, address, area, website, Maps URL, Justdial URL, ratings, lat/lng, sources, first/last seen).
- **BusinessPhone** — one row per normalized phone, indexed, for fast duplicate lookup.
- **BusinessCategory** — a business can belong to several categories.
- **SourceRecord** — the original listing exactly as a source returned it (`rawJson`), unique per `(source, externalId)`. Linked to its Business with the match reason and score.
- **RecordSnapshot** — one row per time a source record is seen: rating, review count, job. This is the collection history.
- **PossibleDuplicate** — pairs that look alike but are not certain enough to auto-merge; reviewed on `/duplicates`.
- **CollectionJob / JobTask / JobLog** — job settings, one task per *source × area × category*, checkpoint (`pageToken`, `collected`), attempts, errors, log lines.

## 5. Duplicate detection

Each incoming record is normalized, then compared with candidate businesses found by Google Place ID, any shared phone, website domain, and businesses in the same area or within ~300 m.

| Evidence | Decision |
|---|---|
| Same Google Place ID | Merge |
| Shared phone + name similarity ≥ 0.30 | Merge |
| Same website domain (not a directory/social domain) + name similarity ≥ 0.30 | Merge |
| Name similarity ≥ 0.85 + (same area, ≤ 150 m apart, or address similarity ≥ 0.6) | Merge |
| Shared phone or domain with a different name; or name ≥ 0.70 in the same area | Flag as possible duplicate |
| Otherwise | New business |

After a merge the Business is **rebuilt from all of its source records** (Google wins for coordinates and Maps data, Justdial for Justdial fields, the most complete address wins, phones are unioned), so merges are repeatable and never lose an original value.

## 6. Collection jobs

1. The user picks areas (or all of Ahmedabad), categories, sources and limits (per task and per job).
2. A job is saved with one task per source × area × category.
3. The runner works through tasks one at a time. After every page it stores the records and checkpoints `pageToken`/`collected`, so a crash or restart resumes mid-task.
4. Transient errors (network, 429, 5xx) retry with exponential back-off (3 tries). Auth/billing errors stop the source; a CAPTCHA/403/block page marks the task `BLOCKED` and is never retried automatically.
5. Pause/cancel is checked between pages. `npm run resume` (or the Resume button) re-queues `RUNNING`/`FAILED` tasks of an interrupted job.

The runner runs inside the Next.js server process (started from the dashboard) or from the CLI. Both use the same DB state, so either can resume the other's job.

## 7. Sources, APIs and limitations

| Source | Access | Limits / notes |
|---|---|---|
| Google Maps | **Places API (New) Text Search** with an API key (`GOOGLE_PLACES_API_KEY`) | Paid per request (Text Search Pro/Enterprise SKU because of phone/website/rating fields). Max 20 results per page, 60 per query. Google's terms limit caching of Places content: Place IDs may be kept indefinitely; other fields should be refreshed (re-run jobs) rather than kept stale for long. Owner names are not provided by Google. |
| Justdial | **No public API.** Default mode imports CSV/JSON files you obtained legitimately (your own JD exports, manual research). Live fetch is **off by default** (`JUSTDIAL_LIVE_FETCH=false`). | Justdial's terms restrict automated access. When live fetch is enabled the collector obeys robots.txt, waits ≥ 5 s between requests, reads only schema.org JSON-LD from public pages and stops on any CAPTCHA/403. If robots.txt disallows the path, nothing is fetched. |
| Business websites | Direct fetch of the website a listing links to | robots.txt checked; homepage + one contact page; only `tel:`, `wa.me`/`api.whatsapp.com` links and JSON-LD contact fields are read. |
| Other directories | CSV import with column mapping | Use exports you are allowed to use (e.g. IndiaMART lead exports, association member lists). |

## 8. Dashboard

- **Overview** — totals, unique businesses, records by source, duplicates merged, possible duplicates, with/without phone, area-wise and category-wise counts.
- **Businesses** — filters: area, category, name, phone, source, website yes/no, phone yes/no; detail page with every source record and its history.
- **Collect** — job form, live progress, logs, resume/cancel; file import.
- **Duplicates** — review possible duplicates: merge or dismiss.
- **Exports** — All Ahmedabad, Bopal, South Bopal, Ambli, Ghuma, and one list per category, as CSV or XLSX; any filtered list can be exported too.

## 9. Implementation order

1. Scaffold Next.js, Tailwind, Prisma/SQLite. 2. Config + normalization. 3. Collectors (Google, Justdial, website, CSV). 4. Ingest + dedup + canonical rebuild. 5. Job runner + CLI. 6. Dashboard + API. 7. Exports. 8. Tests (unit + ingest integration on a test DB), then a live run once an API key is provided.
