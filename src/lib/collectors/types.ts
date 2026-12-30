export type SourceName = "GOOGLE" | "JUSTDIAL" | "WEBSITE" | "IMPORT";

/** One business as a source states it. Fields a source does not provide stay undefined. */
export interface RawBusinessRecord {
  source: SourceName;
  sourceName?: string;
  externalId: string;
  listingUrl?: string;
  name: string;
  phones: string[]; // E.164
  whatsapp?: string; // E.164, only when the source explicitly lists it as WhatsApp
  ownerName?: string;
  address?: string;
  sourceCategory?: string;
  website?: string;
  rating?: number;
  reviewCount?: number;
  latitude?: number;
  longitude?: number;
  businessStatus?: string;
  raw: unknown;
}

export interface CollectContext {
  area: string; // area display name, or "Ahmedabad" for the whole city
  categoryId: string;
  pageToken?: string | null;
  limit: number; // max records for this task
  log: (level: "info" | "warn" | "error", message: string) => Promise<void> | void;
}

export interface CollectPage {
  records: RawBusinessRecord[];
  nextPageToken?: string | null;
}

export interface Collector {
  source: SourceName;
  /** Why the collector cannot run (missing key, disabled), or null if it can. */
  unavailableReason(): string | null;
  /** Yields one page at a time so the runner can checkpoint between pages. */
  pages(ctx: CollectContext): AsyncGenerator<CollectPage>;
}

/** The source refused us (CAPTCHA, 403, robots.txt). Never retried automatically. */
export class BlockedError extends Error {
  readonly kind = "blocked";
}
/** Bad key, billing disabled, API not enabled. Stops the whole source for the job. */
export class FatalSourceError extends Error {
  readonly kind = "fatal";
}
/** Network blips, 429, 5xx. Retried with back-off. */
export class RetryableError extends Error {
  readonly kind = "retryable";
  constructor(message: string, readonly retryAfterMs?: number) {
    super(message);
  }
}
