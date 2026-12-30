export interface Category {
  id: string;
  label: string;
  /** Google text queries; `{area}` is replaced with "<Area>, Ahmedabad". */
  googleQueries: string[];
  /** Justdial search phrase used in live mode and to map imported categories. */
  justdialTerm: string;
  /** Keywords that classify a business into this category (matched on name + source category). */
  keywords: string[];
}

export const CATEGORIES: Category[] = [
  {
    id: "ro-dealer",
    label: "RO Water Purifier Dealers",
    googleQueries: ["RO water purifier dealer in {area}", "water purifier shop in {area}"],
    justdialTerm: "RO Water Purifier Dealers",
    keywords: ["ro dealer", "purifier dealer", "purifier shop", "ro shop", "water purifier", "aquaguard", "kent ro", "pureit", "livpure", "ro system", "ro water"],
  },
  {
    id: "water-filter-dealer",
    label: "Water Filter Dealers",
    googleQueries: ["water filter dealer in {area}"],
    justdialTerm: "Water Filter Dealers",
    keywords: ["water filter", "filter dealer", "filters", "softener"],
  },
  {
    id: "ro-manufacturer",
    label: "RO Water Purifier Manufacturers",
    googleQueries: ["RO water purifier manufacturer in {area}"],
    justdialTerm: "RO Water Purifier Manufacturers",
    keywords: ["manufacturer", "manufacturing", "industries", "mfg"],
  },
  {
    id: "repair-service",
    label: "Water Purifier Repair & Service",
    googleQueries: ["RO water purifier repair service in {area}", "water purifier service centre in {area}"],
    justdialTerm: "Water Purifier Repair & Services",
    keywords: ["repair", "service centre", "service center", "services"],
  },
  {
    id: "installation-maintenance",
    label: "RO Installation & Maintenance",
    googleQueries: ["RO installation and maintenance in {area}"],
    justdialTerm: "RO Installation Services",
    keywords: ["installation", "maintenance", "amc"],
  },
  {
    id: "water-treatment-plant",
    label: "Water Treatment Plants",
    googleQueries: ["water treatment plant supplier in {area}"],
    justdialTerm: "Water Treatment Plant Manufacturers",
    keywords: ["water treatment", "treatment plant", "stp", "etp", "wtp", "effluent", "sewage"],
  },
  {
    id: "industrial-ro",
    label: "Industrial RO Systems",
    googleQueries: ["industrial RO plant in {area}"],
    justdialTerm: "Industrial RO Plant Manufacturers",
    keywords: ["industrial ro", "ro plant", "industrial", "lph", "reverse osmosis plant"],
  },
  {
    id: "commercial-purification",
    label: "Commercial Water Purification Systems",
    googleQueries: ["commercial RO water purifier in {area}"],
    justdialTerm: "Commercial RO Water Purifier Dealers",
    keywords: ["commercial ro", "commercial water", "mineral water plant", "packaged drinking water plant"],
  },
  {
    id: "water-dispenser-dealer",
    label: "Water Dispenser Dealers",
    googleQueries: ["water dispenser dealer in {area}", "water cooler dealer in {area}"],
    justdialTerm: "Water Dispenser Dealers",
    keywords: ["dispenser", "water cooler"],
  },
  {
    id: "spare-parts",
    label: "Water Purifier Spare Parts & Accessories",
    googleQueries: ["RO spare parts shop in {area}"],
    justdialTerm: "RO Spare Part Dealers",
    keywords: ["spare", "spares", "parts", "accessories", "membrane", "cartridge"],
  },
];

export const CATEGORY_BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));

/**
 * A record must mention water purification somewhere (name, source category or types)
 * to be stored. Search engines return loosely related shops; this keeps the list clean.
 */
const RELEVANCE_SUBSTRINGS = [
  "purifier", "purification", "water", "aqua", "filter", "osmosis", "softener",
  "kent", "aquaguard", "pureit", "livpure", "dispenser", "membrane",
];
/** Short tokens must be whole words: "ro" must not match "pro" or "road". */
const RELEVANCE_WORDS = /(^|[^a-z0-9])(ro|r\.\s?o\.?|uv)([^a-z0-9]|$)/;

export function isRelevant(...texts: (string | null | undefined)[]): boolean {
  const t = texts.filter(Boolean).join(" ").toLowerCase();
  return RELEVANCE_SUBSTRINGS.some((k) => t.includes(k)) || RELEVANCE_WORDS.test(t);
}

/** Classifies by keywords; returns category ids in CATEGORIES order (most specific first is not assumed). */
export function classify(...texts: (string | null | undefined)[]): string[] {
  const t = ` ${texts.filter(Boolean).join(" ").toLowerCase()} `;
  const hits: string[] = [];
  for (const c of CATEGORIES) {
    if (c.keywords.some((k) => t.includes(k))) hits.push(c.id);
  }
  return hits;
}

/** Map a free-text category (e.g. from an import file) to one of our ids, or null. */
export function mapCategoryText(text?: string | null): string | null {
  if (!text) return null;
  const lower = text.toLowerCase().trim();
  const exact = CATEGORIES.find(
    (c) => c.id === lower || c.label.toLowerCase() === lower || c.justdialTerm.toLowerCase() === lower,
  );
  if (exact) return exact.id;
  return classify(text)[0] ?? null;
}
