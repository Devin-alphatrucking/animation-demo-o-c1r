import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/lib/db";
import { fetchExportRows, toXlsx } from "../src/lib/export";
import { importFile } from "../src/lib/import-file";
import { ingestRecord, mergeBusinesses } from "../src/lib/ingest";
import { createJob, prepareResume, runJob } from "../src/lib/jobs/runner";
import { dashboardStats, listBusinesses } from "../src/lib/queries";
import type { RawBusinessRecord } from "../src/lib/collectors/types";

// Runs against prisma/test.db (see vitest.config.ts). All values are synthetic test fixtures.

async function reset() {
  await prisma.possibleDuplicate.deleteMany();
  await prisma.recordSnapshot.deleteMany();
  await prisma.sourceRecord.deleteMany();
  await prisma.business.deleteMany();
  await prisma.jobLog.deleteMany();
  await prisma.jobTask.deleteMany();
  await prisma.collectionJob.deleteMany();
}

const google = (over: Partial<RawBusinessRecord> = {}): RawBusinessRecord => ({
  source: "GOOGLE",
  externalId: "place-1",
  listingUrl: "https://maps.google.com/?cid=1",
  name: "Testfresh RO System",
  phones: ["+919825012345"],
  address: "Shop 3, Test Complex, South Bopal, Ahmedabad, Gujarat 380058",
  website: "https://testfresh-ro.example",
  rating: 4.5,
  reviewCount: 20,
  latitude: 23.0205,
  longitude: 72.4701,
  raw: {},
  ...over,
});

describe("ingest + dedup", () => {
  beforeEach(reset);

  it("merges Google and Justdial records of the same business and keeps both originals", async () => {
    const a = await ingestRecord(google(), { queriedArea: "South Bopal", categoryId: "ro-dealer" });
    expect(a.outcome).toBe("created");
    const b = await ingestRecord(
      {
        source: "JUSTDIAL",
        externalId: "jd-1",
        listingUrl: "https://www.justdial.com/test-1",
        name: "Test Fresh RO",
        phones: ["+919825012345", "+917926851234"],
        whatsapp: "+919825012345",
        ownerName: "Test Owner",
        address: "South Bopal, Ahmedabad",
        rating: 4.1,
        reviewCount: 55,
        raw: {},
      },
      { queriedArea: "South Bopal", categoryId: "repair-service" },
    );
    expect(b.outcome).toBe("merged");
    expect(b.businessId).toBe(a.businessId);

    const biz = await prisma.business.findUniqueOrThrow({ where: { id: a.businessId! }, include: { records: true, categories: true } });
    expect(biz.records).toHaveLength(2);
    expect(biz.area).toBe("South Bopal");
    expect(biz.googleRating).toBe(4.5);
    expect(biz.justdialRating).toBe(4.1);
    expect(biz.justdialUrl).toBe("https://www.justdial.com/test-1");
    expect(biz.ownerName).toBe("Test Owner");
    expect(biz.whatsapp).toBe("+919825012345");
    expect(JSON.parse(biz.alternatePhones)).toEqual(["+917926851234"]);
    expect(JSON.parse(biz.sources).sort()).toEqual(["GOOGLE", "JUSTDIAL"]);
    expect(biz.categories.map((c) => c.category).sort()).toEqual(["repair-service", "ro-dealer"]);
  });

  it("keeps the established listing's name and rating when two listings of one source merge", async () => {
    const jd = (id: string, name: string, reviewCount: number, rating: number): RawBusinessRecord => ({
      source: "JUSTDIAL", externalId: id, listingUrl: `https://example.invalid/${id}`, name, phones: ["+919825010001"],
      address: "South Bopal, Ahmedabad", rating, reviewCount, raw: {},
    });
    await ingestRecord(jd("jd-a", "Aquafresh RO System", 21, 4.3));
    const second = await ingestRecord(jd("jd-b", "Aqua Fresh RO", 3, 4.1)); // seen later, thinner
    expect(second.outcome).toBe("merged");
    const b = await prisma.business.findFirstOrThrow();
    expect(b).toMatchObject({ name: "Aquafresh RO System", justdialRating: 4.3, justdialReviewCount: 21, justdialUrl: "https://example.invalid/jd-a" });
  });

  it("updates on re-collection and keeps history snapshots", async () => {
    await ingestRecord(google(), {});
    const again = await ingestRecord(google({ rating: 4.7, reviewCount: 25 }), {});
    expect(again.outcome).toBe("updated");
    const rec = await prisma.sourceRecord.findFirstOrThrow({ include: { snapshots: true } });
    expect(rec.snapshots.map((s) => s.reviewCount).sort()).toEqual([20, 25]);
    expect((await prisma.business.findFirstOrThrow()).googleRating).toBe(4.7);
  });

  it("flags look-alikes instead of merging, and manual merge combines them", async () => {
    await ingestRecord(google(), {});
    const other = await ingestRecord(
      google({ externalId: "place-2", phones: ["+919825099999"], website: undefined, latitude: 23.0207, longitude: 72.4703 }),
      {},
    );
    expect(other.outcome).toBe("flagged");
    expect(await prisma.business.count()).toBe(2);
    const dup = await prisma.possibleDuplicate.findFirstOrThrow();
    await mergeBusinesses(dup.businessAId, dup.businessBId);
    expect(await prisma.business.count()).toBe(1);
    expect(await prisma.sourceRecord.count()).toBe(2);
  });

  it("rejects out-of-city and unrelated records", async () => {
    expect((await ingestRecord(google({ externalId: "x", address: "Ring Rd, Surat, Gujarat", latitude: 21.17, longitude: 72.83 }))).outcome).toBe("rejected");
    expect((await ingestRecord(google({ externalId: "y", name: "Pro Hardware Store", website: undefined }))).outcome).toBe("rejected");
  });

  it("imports a CSV, maps columns, dedups against existing data, filters and exports", async () => {
    await ingestRecord(google(), { categoryId: "ro-dealer" });
    const csv = [
      "Business Name,Phone,Address,Locality,Category,Rating",
      'Testfresh RO,"098250 12345",South Bopal Ahmedabad,South Bopal,RO Water Purifier Dealers,4.0',
      "Test Ghuma Water Solutions,9825077777,Ghuma Ahmedabad,Ghuma,Water Filter Dealers,",
      ",9825000000,,,,",
    ].join("\n");
    const res = await importFile(csv, "jd.csv", "JUSTDIAL");
    expect(res).toMatchObject({ rows: 3, created: 1, merged: 1, rejected: 0 });
    expect(res.skipped).toHaveLength(1);

    const stats = await dashboardStats();
    expect(stats).toMatchObject({ unique: 2, records: 3, google: 1, justdial: 2, duplicatesMerged: 1, bothSources: 1 });

    expect((await listBusinesses({ area: "ghuma" })).total).toBe(1);
    expect((await listBusinesses({ phone: "98250 12345" })).total).toBe(1);
    expect((await listBusinesses({ source: "BOTH" })).total).toBe(1);
    expect((await listBusinesses({ hasWebsite: "no" })).total).toBe(1);

    const rows = await fetchExportRows({ area: "south-bopal" }, "csv");
    expect(rows).toHaveLength(1);
    expect(rows[0]["Primary Phone"]).toBe("098250 12345");
    const xlsx = await toXlsx([{ name: "x", rows }], { title: "t" });
    expect(xlsx.subarray(0, 2).toString()).toBe("PK");
  });
});

describe("job runner", () => {
  beforeEach(reset);
  afterAll(() => vi.unstubAllGlobals());

  it("checkpoints per page, retries a failed page from the checkpoint, and completes", async () => {
    process.env.GOOGLE_PLACES_API_KEY = "test-key";
    const place = (i: number) => ({
      id: `pl-${i}`,
      displayName: { text: `Test Aqua RO ${String.fromCharCode(65 + i)}${i}x` },
      formattedAddress: "Bopal, Ahmedabad, Gujarat",
      nationalPhoneNumber: `098250 ${String(10000 + i)}`,
      location: { latitude: 23.03 + i * 0.01, longitude: 72.46 },
    });
    let call = 0;
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      call++;
      const body = JSON.parse(String(init.body));
      if (call === 2) return new Response("upstream error", { status: 503 }); // second request fails once
      if (!body.pageToken) return Response.json({ places: [place(1), place(2)], nextPageToken: "tok2" });
      return Response.json({ places: [place(3)] });
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 1000 });

    const job = await createJob({ areas: ["bopal"], categories: ["spare-parts"], sources: ["GOOGLE"], limitPerTask: 60, enrichWebsites: false });
    await runJob(job.id);
    vi.useRealTimers();

    const done = await prisma.collectionJob.findUniqueOrThrow({ where: { id: job.id }, include: { tasks: true } });
    expect(done.status).toBe("COMPLETED");
    expect(done.tasks[0]).toMatchObject({ status: "DONE", collected: 3, attempts: 1 });
    expect(await prisma.business.count()).toBe(3);
    // Retry resumed with the saved page token instead of starting over.
    const tokens = fetchMock.mock.calls.map((c) => JSON.parse(String((c[1] as RequestInit).body)).pageToken ?? null);
    expect(tokens).toEqual([null, "tok2", "tok2"]);
  });

  it("stops a source on auth errors and can be resumed later", async () => {
    process.env.GOOGLE_PLACES_API_KEY = "bad-key";
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"error":"API key not valid"}', { status: 403 })));
    const job = await createJob({ areas: ["bopal", "ambli"], categories: ["ro-dealer"], sources: ["GOOGLE", "JUSTDIAL"], enrichWebsites: false });
    await runJob(job.id);
    const tasks = await prisma.jobTask.findMany({ where: { jobId: job.id }, orderBy: { id: "asc" } });
    expect(tasks.map((t) => `${t.source}:${t.status}`)).toEqual(["GOOGLE:FAILED", "GOOGLE:SKIPPED", "JUSTDIAL:SKIPPED", "JUSTDIAL:SKIPPED"]);
    expect((await prisma.collectionJob.findUniqueOrThrow({ where: { id: job.id } })).status).toBe("FAILED");

    await prepareResume(job.id);
    const requeued = await prisma.jobTask.count({ where: { jobId: job.id, status: "PENDING" } });
    expect(requeued).toBe(1); // only the FAILED task; SKIPPED/BLOCKED stay as they were
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});
