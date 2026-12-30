import { AHMEDABAD_BOUNDS } from "../config/areas";
import { CATEGORY_BY_ID } from "../config/categories";
import { extractPhones } from "../normalize";
import { sleep } from "./http";
import {
  type CollectContext,
  type CollectPage,
  type Collector,
  FatalSourceError,
  type RawBusinessRecord,
  RetryableError,
} from "./types";

/**
 * Google Places API (New) — Text Search.
 * Docs: https://developers.google.com/maps/documentation/places/web-service/text-search
 * Max 20 results per page and 60 per query. Requesting phone/website/rating fields bills
 * the request at the Text Search Pro/Enterprise SKU.
 */
const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";
const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.rating",
  "places.userRatingCount",
  "places.location",
  "places.types",
  "places.primaryTypeDisplayName",
  "places.businessStatus",
  "nextPageToken",
].join(",");

export interface GooglePlace {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
  location?: { latitude: number; longitude: number };
  types?: string[];
  primaryTypeDisplayName?: { text: string };
  businessStatus?: string;
}

export function mapGooglePlace(p: GooglePlace): RawBusinessRecord | null {
  const name = p.displayName?.text?.trim();
  if (!p.id || !name) return null;
  return {
    source: "GOOGLE",
    externalId: p.id,
    listingUrl: p.googleMapsUri,
    name,
    phones: extractPhones(p.internationalPhoneNumber, p.nationalPhoneNumber),
    address: p.formattedAddress,
    sourceCategory: p.primaryTypeDisplayName?.text ?? p.types?.join(", "),
    website: p.websiteUri,
    rating: p.rating,
    reviewCount: p.userRatingCount,
    latitude: p.location?.latitude,
    longitude: p.location?.longitude,
    businessStatus: p.businessStatus,
    raw: p,
  };
}

export function buildQueries(area: string, categoryId: string): string[] {
  const cat = CATEGORY_BY_ID.get(categoryId);
  if (!cat) throw new Error(`Unknown category ${categoryId}`);
  const where = area.toLowerCase() === "ahmedabad" ? "Ahmedabad, Gujarat" : `${area}, Ahmedabad, Gujarat`;
  return cat.googleQueries.map((q) => q.replace("{area}", where));
}

export class GooglePlacesCollector implements Collector {
  source = "GOOGLE" as const;
  constructor(private apiKey = process.env.GOOGLE_PLACES_API_KEY ?? "") {}

  unavailableReason() {
    return this.apiKey ? null : "GOOGLE_PLACES_API_KEY is not set in .env";
  }

  private async search(textQuery: string, pageToken?: string): Promise<{ places: GooglePlace[]; next?: string }> {
    const body: Record<string, unknown> = {
      textQuery,
      pageSize: 20,
      languageCode: "en",
      regionCode: "IN",
      locationBias: { rectangle: AHMEDABAD_BOUNDS },
    };
    if (pageToken) body.pageToken = pageToken;
    let res: Response;
    try {
      res = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": this.apiKey,
          "X-Goog-FieldMask": FIELD_MASK,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
    } catch (e) {
      throw new RetryableError(`Google network error: ${(e as Error).message}`);
    }
    if (res.ok) {
      const json = (await res.json()) as { places?: GooglePlace[]; nextPageToken?: string };
      return { places: json.places ?? [], next: json.nextPageToken };
    }
    const text = await res.text();
    if (res.status === 429) throw new RetryableError(`Google quota/rate limit (429): ${text.slice(0, 300)}`, 30000);
    if (res.status >= 500) throw new RetryableError(`Google ${res.status}: ${text.slice(0, 300)}`);
    if (res.status === 401 || res.status === 403)
      throw new FatalSourceError(`Google rejected the API key or billing/API is not enabled (${res.status}): ${text.slice(0, 300)}`);
    throw new FatalSourceError(`Google request failed (${res.status}): ${text.slice(0, 300)}`);
  }

  /**
   * The page token stored by the runner encodes which query of the category we are on:
   * "<queryIndex>|<googlePageToken>" so a resumed task continues exactly where it stopped.
   */
  async *pages(ctx: CollectContext): AsyncGenerator<CollectPage> {
    const queries = buildQueries(ctx.area, ctx.categoryId);
    let [qi, token] = parseToken(ctx.pageToken);
    let yielded = 0;
    while (qi < queries.length && yielded < ctx.limit) {
      if (token) await sleep(2000); // page tokens need a moment to become valid
      const { places, next } = await this.search(queries[qi], token ?? undefined);
      const records = places.map(mapGooglePlace).filter((r): r is RawBusinessRecord => !!r);
      yielded += records.length;
      if (next && yielded < ctx.limit) {
        token = next;
      } else {
        qi += 1;
        token = null;
      }
      const done = qi >= queries.length || yielded >= ctx.limit;
      yield { records, nextPageToken: done ? null : `${qi}|${token ?? ""}` };
    }
  }
}

function parseToken(t?: string | null): [number, string | null] {
  if (!t) return [0, null];
  const i = t.indexOf("|");
  if (i < 0) return [0, t];
  return [Number(t.slice(0, i)) || 0, t.slice(i + 1) || null];
}
