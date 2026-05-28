import { XMLParser } from "fast-xml-parser";
import type { Account } from "../universe";
import { shortCompanyName } from "../universe";
import { matchTitle } from "../titles";
import type { Candidate } from "../types";

const NEWS_BASE = "https://news.google.com/rss/search";

const HR_TERMS = [
  "CHRO",
  "Chief Human Resources Officer",
  "Chief People Officer",
  "CPO",
  "Chief Diversity Officer",
  "Head of HR",
  "Head of Human Resources",
  "Head of People",
  "Head HR",
  "Head People",
  "VP HR",
  "Vice President HR",
  "VP People",
  "SVP HR",
  "EVP HR",
  "Director HR",
  "Director People",
  "Director Human Resources",
  "Head of Talent",
  "Head of L&D",
  "Head of Learning",
  "Head of Total Rewards",
  "Head of Compensation",
  "Head of DEI",
  "Head of Diversity",
  "Head of Employee Experience",
  "Head of Engagement",
  "Head HRBP",
  "HR Business Partner",
];

const APPOINT_TERMS = [
  "appoints",
  "appointed",
  "names",
  "named as",
  "named",
  "joins as",
  "joins",
  "to join",
  "to lead",
  "elevates",
  "elevated",
  "promotes",
  "promoted",
  "takes over",
  "takes charge",
  "steps in as",
  "steps in",
  "tapped as",
  "tapped to lead",
  "moves to",
  "becomes",
  "onboards",
  "welcomes",
  "hires",
  "appointment",
  "new CHRO",
  "new CPO",
  "new Head of HR",
  "new Head of People",
  "new Chief People Officer",
];

function buildQuery(companyName: string): string {
  const short = shortCompanyName(companyName);
  const hrOr = HR_TERMS.map((t) => `"${t}"`).join(" OR ");
  const appointOr = APPOINT_TERMS.map((t) => `"${t}"`).join(" OR ");
  return `"${short}" (${appointOr}) (${hrOr})`;
}

export function newsRssUrl(companyName: string): string {
  const q = buildQuery(companyName);
  const params = new URLSearchParams({
    q,
    hl: "en-IN",
    gl: "IN",
    ceid: "IN:en",
  });
  return `${NEWS_BASE}?${params.toString()}`;
}

type RssItem = {
  title?: string;
  link?: string;
  pubDate?: string;
  description?: string;
  source?: string | { "#text"?: string };
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
});

async function fetchRss(url: string, signal: AbortSignal): Promise<RssItem[]> {
  const res = await fetch(url, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (compatible; MylynkNewDecisionMakerBot/1.0; +https://mylynk.ai)",
      accept: "application/rss+xml, application/xml, text/xml",
    },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Google News RSS ${res.status}`);
  }
  const xml = await res.text();
  const parsed = parser.parse(xml);
  const items = parsed?.rss?.channel?.item;
  if (!items) return [];
  return Array.isArray(items) ? items : [items];
}

function withinWindow(pubDate: string | undefined, days: number): boolean {
  if (!pubDate) return false;
  const t = Date.parse(pubDate);
  if (Number.isNaN(t)) return false;
  const ageMs = Date.now() - t;
  return ageMs <= days * 24 * 60 * 60 * 1000;
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function looksLikeHrAppointment(title: string, description?: string): boolean {
  const blob = (title + " " + (description || "")).toLowerCase();
  const hasAppoint = APPOINT_TERMS.some((a) => blob.includes(a.toLowerCase()));
  const hasHr = HR_TERMS.some((t) => blob.includes(t.toLowerCase()));
  return hasAppoint && hasHr;
}

const COMPANY_TOKEN_STOPWORDS = new Set([
  "the",
  "of",
  "and",
  "ltd",
  "limited",
  "company",
  "co",
  "corporation",
  "corp",
  "inc",
  "pvt",
  "private",
  "bank",
  "insurance",
  "life",
  "general",
  "india",
  "indian",
  "finance",
  "services",
  "holdings",
  "group",
]);

function companyTokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !COMPANY_TOKEN_STOPWORDS.has(tok));
}

function headlineMentionsCompany(headline: string, companyName: string): boolean {
  const hay = headline.toLowerCase();
  const fullShort = shortCompanyName(companyName).toLowerCase().trim();
  if (fullShort.length >= 4 && hay.includes(fullShort)) return true;
  const tokens = companyTokens(companyName);
  if (tokens.length === 0) return false;
  const distinctive = tokens.filter((t) => t.length >= 4);
  if (distinctive.length === 0) {
    return tokens.some((t) => hay.includes(t));
  }
  return distinctive.some((t) => hay.includes(t));
}

export type DetectNewsOptions = {
  windowDays?: number;
  perRequestTimeoutMs?: number;
  concurrency?: number;
  onProgress?: (done: number, total: number) => void;
};

export async function detectFromNews(
  accounts: Account[],
  options: DetectNewsOptions = {}
): Promise<Candidate[]> {
  const windowDays = options.windowDays ?? Number(process.env.DETECT_WINDOW_DAYS ?? 30);
  const timeoutMs = options.perRequestTimeoutMs ?? 15_000;
  const concurrency = Math.max(1, Math.min(20, options.concurrency ?? 8));

  const candidates: Candidate[] = [];
  let done = 0;

  async function processOne(account: Account): Promise<void> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const items = await fetchRss(newsRssUrl(account.company_name), ctrl.signal);
      for (const item of items) {
        const title = stripHtml(item.title || "");
        const desc = item.description ? stripHtml(item.description) : "";
        if (!title) continue;
        if (!withinWindow(item.pubDate, windowDays)) continue;
        if (!looksLikeHrAppointment(title, desc)) continue;
        if (!headlineMentionsCompany(title, account.company_name)) continue;
        const titleMatch = matchTitle(title) || matchTitle(desc);
        if (!titleMatch) continue;
        candidates.push({
          source: "news",
          company: account,
          headline: title,
          snippet: desc,
          url: item.link || "",
          publishedAt: item.pubDate,
          rawTitle: titleMatch.canonical,
        });
      }
    } catch (err) {
      console.warn(
        `[news] ${account.company_name}: ${(err as Error).message || "fetch failed"}`
      );
    } finally {
      clearTimeout(timer);
      done++;
      options.onProgress?.(done, accounts.length);
    }
  }

  const queue = [...accounts];
  const workers: Promise<void>[] = [];
  for (let i = 0; i < concurrency; i++) {
    workers.push(
      (async () => {
        while (queue.length) {
          const next = queue.shift();
          if (!next) return;
          await processOne(next);
        }
      })()
    );
  }
  await Promise.all(workers);

  return candidates;
}
