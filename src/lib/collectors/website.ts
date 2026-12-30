import * as cheerio from "cheerio";
import { extractPhones, normalizePhone, websiteDomain } from "../normalize";
import { politeFetchHtml } from "./http";

export interface WebsiteContacts {
  phones: string[];
  whatsapp?: string;
  pagesRead: string[];
}

/** Pull contacts a business publishes on its own site: tel: links, WhatsApp links, JSON-LD telephone. */
export function extractContacts(html: string): { phones: string[]; whatsapp?: string; contactLink?: string } {
  const $ = cheerio.load(html);
  const phones = new Set<string>();
  let whatsapp: string | undefined;
  $('a[href^="tel:"]').each((_, el) => {
    const n = normalizePhone(decodeURIComponent(($(el).attr("href") ?? "").slice(4)));
    if (n) phones.add(n);
  });
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    const m =
      href.match(/wa\.me\/(\+?\d{10,15})/i) ??
      href.match(/(?:api\.)?whatsapp\.com\/send\/?\?(?:[^#]*&)?phone=(\+?\d{10,15})/i);
    if (m && !whatsapp) {
      const n = normalizePhone(m[1].startsWith("+") ? m[1] : `+${m[1]}`) ?? normalizePhone(m[1]);
      if (n) whatsapp = n;
    }
  });
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const text = $(el).text();
      for (const m of text.matchAll(/"telephone"\s*:\s*"([^"]+)"/g)) extractPhones(m[1]).forEach((p) => phones.add(p));
    } catch {
      /* ignore */
    }
  });
  let contactLink: string | undefined;
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    const text = $(el).text().toLowerCase();
    if (!contactLink && (/contact/i.test(href) || text.includes("contact"))) contactLink = href;
  });
  return { phones: [...phones], whatsapp, contactLink };
}

/** Reads the homepage and, if linked, one contact page on the same domain. robots.txt applies. */
export async function collectWebsiteContacts(site: string): Promise<WebsiteContacts> {
  const home = new URL(site);
  const pagesRead: string[] = [];
  const html = await politeFetchHtml(home.toString());
  pagesRead.push(home.toString());
  const first = extractContacts(html);
  const phones = new Set(first.phones);
  let whatsapp = first.whatsapp;
  if (first.contactLink) {
    try {
      const contactUrl = new URL(first.contactLink, home);
      if (websiteDomain(contactUrl.toString()) === websiteDomain(home.toString()) && contactUrl.toString() !== home.toString()) {
        const c = extractContacts(await politeFetchHtml(contactUrl.toString()));
        pagesRead.push(contactUrl.toString());
        c.phones.forEach((p) => phones.add(p));
        whatsapp ??= c.whatsapp;
      }
    } catch {
      /* contact page is optional */
    }
  }
  return { phones: [...phones], whatsapp, pagesRead };
}
