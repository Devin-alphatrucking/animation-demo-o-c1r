import { describe, expect, it } from "vitest";
import { detectArea, isInAhmedabadBounds } from "../src/lib/config/areas";
import { classify, isRelevant, mapCategoryText } from "../src/lib/config/categories";
import { parseCsv, rowsToRecords } from "../src/lib/collectors/csv-import";
import { buildQueries, mapGooglePlace } from "../src/lib/collectors/google-places";
import { looksBlocked } from "../src/lib/collectors/http";
import { JustdialCollector, parseJustdialJsonLd } from "../src/lib/collectors/justdial";
import { extractContacts } from "../src/lib/collectors/website";
import { decide } from "../src/lib/dedup/matcher";
import { nameSimilarity } from "../src/lib/dedup/similarity";
import { toCsv } from "../src/lib/export";
import { extractPhones, isSharedDomain, normalizeName, normalizePhone, websiteDomain } from "../src/lib/normalize";

// Fixture values below are synthetic and exist only in tests.

describe("normalize", () => {
  it("normalizes Indian mobile and landline numbers to E.164", () => {
    expect(normalizePhone("098250 12345")).toBe("+919825012345");
    expect(normalizePhone("+91-98250-12345")).toBe("+919825012345");
    expect(normalizePhone("079 2685 1234")).toBe("+917926851234");
    expect(normalizePhone("12345")).toBeNull();
  });
  it("splits multi-number fields", () => {
    expect(extractPhones("98250 12345, 079-26851234 / 98250 12345")).toEqual(["+919825012345", "+917926851234"]);
  });
  it("normalizes names", () => {
    expect(normalizeName("Shree Aqua R.O. Systems Pvt. Ltd. (Bopal)")).toBe("shree aqua ro systems");
  });
  it("detects own vs shared domains", () => {
    expect(websiteDomain("https://www.example-ro.in/contact")).toBe("example-ro.in");
    expect(isSharedDomain("justdial.com")).toBe(true);
    expect(isSharedDomain("m.facebook.com")).toBe(true);
    expect(isSharedDomain("example-ro.in")).toBe(false);
  });
});

describe("areas", () => {
  it("prefers South Bopal over Bopal and GIDC estates over parent locality", () => {
    expect(detectArea("Shop 4, Iscon Platinum, South Bopal, Ahmedabad")?.name).toBe("South Bopal");
    expect(detectArea("12, Bopal - Ghuma Rd, Bopal, Ahmedabad 380058")?.name).toBe("Bopal");
    expect(detectArea("Plot 22, Naroda GIDC, Ahmedabad")?.name).toBe("Naroda GIDC");
    expect(detectArea("Ambli Road, Ahmedabad")?.name).toBe("Ambli");
  });
  it("does not match area names inside other words", () => {
    expect(detectArea("Solanki Complex, Ahmedabad")).toBeNull(); // "Sola" inside "Solanki"
    expect(detectArea(null)).toBeNull();
  });
  it("checks the city bounding box", () => {
    expect(isInAhmedabadBounds(23.03, 72.46)).toBe(true); // Bopal
    expect(isInAhmedabadBounds(21.17, 72.83)).toBe(false); // Surat
  });
});

describe("categories", () => {
  it("rejects unrelated shops and accepts RO businesses", () => {
    expect(isRelevant("Pro Hardware Store")).toBe(false);
    expect(isRelevant("Jalaram Electronics")).toBe(false);
    expect(isRelevant("Shree RO System")).toBe(true);
    expect(isRelevant("Om Enterprises", "Water purification company")).toBe(true);
  });
  it("classifies by keywords and maps free text", () => {
    expect(classify("Aqua RO Repair Services")).toContain("repair-service");
    expect(mapCategoryText("RO Water Purifier Dealers")).toBe("ro-dealer");
    expect(mapCategoryText("Industrial RO Plant Manufacturers")).toBe("industrial-ro");
    expect(mapCategoryText("RO Water Purifier Manufacturers")).toBe("ro-manufacturer");
  });
});

describe("matching", () => {
  const base = { phones: [], domain: null, latitude: null, longitude: null, area: null, address: null };
  it("scores distinctive names, not generic trade words", () => {
    expect(nameSimilarity("Aquafresh RO Bopal", "Aqua Fresh RO System")).toBeGreaterThan(0.85);
    expect(nameSimilarity("Shree Aqua RO", "Shiv Aqua RO")).toBeLessThan(0.7);
  });
  it("merges on same Place ID, shared phone, or strong name + same area", () => {
    expect(decide({ ...base, name: "A", googlePlaceId: "p1" }, { ...base, name: "B", googlePlaceId: "p1" }).action).toBe("merge");
    expect(
      decide({ ...base, name: "Sai RO Care", phones: ["+919825012345"] }, { ...base, name: "Sai RO Care Centre", phones: ["+919825012345"] }).action,
    ).toBe("merge");
    expect(decide({ ...base, name: "Aquafresh RO", area: "Bopal" }, { ...base, name: "Aqua Fresh RO", area: "Bopal" }).action).toBe("merge");
  });
  it("only flags weaker evidence", () => {
    expect(
      decide({ ...base, name: "Krishna Electronics", phones: ["+919825012345"] }, { ...base, name: "Mahadev Water Tech", phones: ["+919825012345"] }).action,
    ).toBe("flag");
    // Two distinct Google places are never auto-merged.
    expect(
      decide({ ...base, name: "Sai RO", googlePlaceId: "p1", phones: ["+919825012345"] }, { ...base, name: "Sai RO", googlePlaceId: "p2", phones: ["+919825012345"] }).action,
    ).toBe("flag");
    expect(decide({ ...base, name: "Aquafresh RO", area: "Bopal" }, { ...base, name: "Aquafresh RO", area: "Maninagar" }).action).toBe("none");
  });
});

describe("collectors", () => {
  it("builds Google queries per area", () => {
    expect(buildQueries("Bopal", "ro-dealer")[0]).toBe("RO water purifier dealer in Bopal, Ahmedabad, Gujarat");
    expect(buildQueries("Ahmedabad", "spare-parts")[0]).toBe("RO spare parts shop in Ahmedabad, Gujarat");
  });
  it("maps a Places API (New) result", () => {
    const r = mapGooglePlace({
      id: "ChIJtest",
      displayName: { text: "Test RO Point" },
      formattedAddress: "Bopal, Ahmedabad, Gujarat 380058, India",
      nationalPhoneNumber: "098250 12345",
      internationalPhoneNumber: "+91 98250 12345",
      rating: 4.6,
      userRatingCount: 31,
      location: { latitude: 23.03, longitude: 72.46 },
      googleMapsUri: "https://maps.google.com/?cid=1",
    });
    expect(r).toMatchObject({ source: "GOOGLE", externalId: "ChIJtest", phones: ["+919825012345"], rating: 4.6, reviewCount: 31 });
  });
  it("builds Justdial URLs and reads only JSON-LD", () => {
    expect(JustdialCollector.searchUrl("South Bopal", "ro-dealer", 2)).toBe(
      "https://www.justdial.com/Ahmedabad/RO-Water-Purifier-Dealers-in-South-Bopal/page-2",
    );
    const html = `<script type="application/ld+json">{"@type":"ItemList","itemListElement":[{"@type":"ListItem","item":{"@type":"LocalBusiness","name":"Test Aqua","telephone":"09825012345","url":"https://www.justdial.com/x","address":{"streetAddress":"Ambli Rd","addressLocality":"Ahmedabad"},"aggregateRating":{"ratingValue":"4.2","ratingCount":"12"}}}]}</script>`;
    const recs = parseJustdialJsonLd(html, "https://www.justdial.com/list");
    expect(recs).toHaveLength(1);
    expect(recs[0]).toMatchObject({ name: "Test Aqua", phones: ["+919825012345"], rating: 4.2, reviewCount: 12, address: "Ambli Rd, Ahmedabad" });
  });
  it("detects block pages but not ordinary pages with a reCAPTCHA widget", () => {
    expect(looksBlocked(403, "")).toBe(true);
    expect(looksBlocked(200, "<title>Just a moment...</title>")).toBe(true);
    expect(looksBlocked(200, `<title>Contact us</title><div class="g-recaptcha"></div>${"x".repeat(20000)}`)).toBe(false);
  });
  it("extracts website contacts from tel:, WhatsApp links and JSON-LD", () => {
    const c = extractContacts(
      `<a href="tel:+919825012345">Call</a><a href="https://wa.me/919825099999">WhatsApp</a><a href="/contact-us">Contact</a><script type="application/ld+json">{"telephone":"079 2685 1234"}</script>`,
    );
    expect(c.phones.sort()).toEqual(["+917926851234", "+919825012345"]);
    expect(c.whatsapp).toBe("+919825099999");
    expect(c.contactLink).toBe("/contact-us");
  });
  it("parses CSV and maps flexible headers without inventing fields", () => {
    const rows = parseCsv('Business Name,Mobile,Locality,JD Rating\r\n"Test RO, Bopal",98250 12345,Bopal,4.1\r\n,,,\r\n');
    expect(rows).toHaveLength(2);
    const res = rowsToRecords([{ "Business Name": "Test RO, Bopal", Mobile: "98250 12345", Locality: "Bopal", "JD Rating": "4.1" }], "JUSTDIAL");
    expect(res.records[0]).toMatchObject({ name: "Test RO, Bopal", phones: ["+919825012345"], importArea: "Bopal", rating: 4.1 });
    expect(res.records[0].website).toBeUndefined();
    expect(res.records[0].ownerName).toBeUndefined();
  });
});

describe("export", () => {
  it("writes BOM, escapes and guards formula injection", () => {
    const csv = toCsv([{ "Business Name": '=HYPERLINK("x")', Address: "A, B" }]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"A, B"');
  });
});
