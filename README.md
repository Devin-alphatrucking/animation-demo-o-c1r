# Ahmedabad RO Water Purifier & Water Filter — Lead Generation System

Collects real RO / water-purifier / water-treatment businesses in Ahmedabad from Google Maps (official Places API),
Justdial data and other permitted directories. It merges them into one deduplicated database and exports clean
Excel/CSV lead lists. Priority areas: **Bopal, South Bopal, Ambli, Ghuma**, plus 68 more Ahmedabad localities and
industrial estates.

Architecture, data model, dedup rules and source limitations: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Setup

Requirements: Node.js 22+ (tested on 24), npm.

```powershell
npm install
copy .env.example .env      # then edit .env
npm run db:push             # creates prisma/dev.db
npm run dev                 # http://localhost:3000
```

npm 11 asks you to approve dependency install scripts. Prisma and esbuild need theirs:
`npm install-scripts approve prisma @prisma/client @prisma/engines esbuild`.

### Google Places API key

1. Google Cloud Console → create/select a project → enable **Places API (New)** → set up billing.
2. Credentials → create an API key and restrict it to *Places API (New)*.
3. Put it in `.env` as `GOOGLE_PLACES_API_KEY="..."`.

**Cost.** Each request returns up to 20 places, with at most 3 pages per query. Because we request phone, website and
rating fields, Google bills these at the Text Search *Pro/Enterprise* SKU. Check current prices and the monthly free
usage on Google's pricing page. Upper bound on requests per job:

| Selection | Queries | Max requests |
|---|---|---|
| 1 area × all 10 categories | 13 | 39 |
| 4 priority areas × all categories | 52 | 156 |
| All 72 areas × all categories | 936 | 2,808 |
| "Entire Ahmedabad" city-wide × all categories | 13 | 39 (but only 60 results per query) |

Use *Limit per area × category* and *Stop after* to cap spend.

## Using it

- **Collect & Import** — choose areas (priority / all / city-wide), categories, sources and limits, then start.
  Progress, per-task status and the log update live. **Cancel** stops between pages. **Resume** continues an
  interrupted or failed job from the last saved page.
- **Import** — upload a CSV/JSON of Justdial listings or another directory's export. Column names are matched
  flexibly (Name, Phone/Mobile, Alternate Phone, WhatsApp, Owner/Contact Person, Address, Area/Locality, Category,
  Rating, Reviews/Votes, URL, Website, Latitude, Longitude). Re-importing the same file updates records; it does not
  duplicate them.
- **Businesses** — filter by name, contact number, area, category, source, website yes/no and phone yes/no. Export the
  filtered list. Each business page shows every original source record, its raw data and its collection history.
- **Duplicates** — look-alike pairs that were not certain enough to auto-merge. Merge them or dismiss them.
- **Exports** — All Ahmedabad, Bopal, South Bopal, Ambli, Ghuma, and each category, as Excel or CSV, plus one workbook
  with a sheet per category.

### Command line

```powershell
npm run collect -- --areas priority --categories all --sources GOOGLE --limit 60
npm run collect -- --areas all --categories ro-dealer,repair-service --max 500
npm run resume                      # resume the latest unfinished job (or: npm run resume -- <jobId>)
npm run import -- --file data\imports\justdial.csv --source JUSTDIAL
npm run import -- --file indiamart.csv --source IMPORT --name IndiaMART
npm run export                      # writes every export to exports\<date>\
npm test                            # unit + integration tests (use prisma/test.db)
```

Area ids are in `src/lib/config/areas.ts` and category ids in `src/lib/config/categories.ts`.

## Data rules

- Nothing is invented. Empty cells mean no source stated that field.
- **Area** is set only when the address names a known locality, or when an import file's Area column does. The area a
  search was run for is stored separately as "Searched in", because a search for Bopal also returns nearby shops.
- **WhatsApp** is filled only when a source lists it explicitly: an import column, or a `wa.me` link on the business's
  own website. A mobile number is never assumed to be on WhatsApp.
- Records outside Ahmedabad, permanently closed, or not water-related (e.g. a hardware store returned by a loose search)
  are rejected and counted in the job log.
- Google's terms limit how long Places content may be cached (Place IDs may be kept). Re-run jobs to refresh data
  rather than relying on very old records.

## Justdial

Justdial has no public API, and its terms of use restrict automated access. The supported route is **Import**, using
data you are allowed to use. An opt-in live collector exists (`JUSTDIAL_LIVE_FETCH=true`) for use only with
permission. It obeys robots.txt, waits at least 5 s between requests, identifies itself honestly, reads only the
schema.org data published in the page, and stops at the first CAPTCHA/403. It does not bypass any of these. Justdial
pages load listings with JavaScript and use bot protection, so expect it to stop with "blocked" or "no structured
data".

## Switching to PostgreSQL

In `prisma/schema.prisma` set `provider = "postgresql"`, set `DATABASE_URL` to your Postgres URL, then run
`npm run db:push`. Name search is case-insensitive on SQLite. On PostgreSQL add `mode: "insensitive"` to the
`contains` filters in `src/lib/queries.ts`.

## Project layout

```
src/lib/config       areas (72 localities, detection) and categories (queries, keywords)
src/lib/collectors   google-places, justdial, website enrichment, csv-import, polite http
src/lib/dedup        name/address similarity and merge decisions
src/lib/ingest.ts    store → match → merge/flag/create; canonical rebuild in canonical.ts
src/lib/jobs         checkpointed job runner (retries, resume, cancel)
src/lib/export.ts    CSV/XLSX + predefined export sets
src/app              dashboard pages and /api routes
scripts              CLI: collect, resume, import, export
tests                vitest unit + integration (isolated test DB)
```
