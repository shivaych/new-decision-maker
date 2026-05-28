import type { Account } from "../universe";
import { shortCompanyName } from "../universe";
import { matchTitle } from "../titles";
import type { Candidate } from "../types";

const SERPER_ENDPOINT = "https://google.serper.dev/search";

const HR_TITLE_QUERY_PARTS = [
  '"CHRO"',
  '"Chief Human Resources Officer"',
  '"Chief People Officer"',
  '"CPO"',
  '"Head of HR"',
  '"Head of Human Resources"',
  '"VP HR"',
  '"VP People"',
  '"Director HR"',
  '"Head of Talent Acquisition"',
  '"Head of L&D"',
  '"Head of Total Rewards"',
];

function buildSerperQuery(companyName: string): string {
  const short = shortCompanyName(companyName);
  const titles = HR_TITLE_QUERY_PARTS.join(" OR ");
  return `site:linkedin.com/in "${short}" (${titles})`;
}

type SerperOrganic = {
  title?: string;
  link?: string;
  snippet?: string;
  date?: string;
  position?: number;
};

type SerperResponse = {
  organic?: SerperOrganic[];
};

async function serperSearch(query: string, signal: AbortSignal): Promise<SerperOrganic[]> {
  const apiKey = process.env.SERPER_API_KEY;
  if (!apiKey) throw new Error("SERPER_API_KEY is not set");

  const res = await fetch(SERPER_ENDPOINT, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      q: query,
      gl: "in",
      hl: "en",
      tbs: "qdr:m",
      num: 10,
    }),
    signal,
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Serper ${res.status}: ${body.slice(0, 200)}`);
  }
  const json = (await res.json()) as SerperResponse;
  return json.organic || [];
}

function extractNameFromLinkedinTitle(linkedinTitle: string): string | null {
  const cleaned = linkedinTitle.replace(/\s*\|\s*LinkedIn\s*$/i, "").trim();
  const parts = cleaned.split(" - ");
  if (parts.length >= 1 && parts[0].length > 1 && parts[0].length < 80) {
    return parts[0].trim();
  }
  return null;
}

function extractTitleFromLinkedin(snippetOrTitle: string): string | null {
  const parts = snippetOrTitle.split(" - ");
  for (const p of parts.slice(1)) {
    if (matchTitle(p)) return p.trim();
  }
  return null;
}

export type DetectSerperOptions = {
  perRequestTimeoutMs?: number;
  concurrency?: number;
  onProgress?: (done: number, total: number) => void;
  maxCompanies?: number;
};

export async function detectFromSerper(
  accounts: Account[],
  options: DetectSerperOptions = {}
): Promise<Candidate[]> {
  const timeoutMs = options.perRequestTimeoutMs ?? 20_000;
  const concurrency = Math.max(1, Math.min(8, options.concurrency ?? 4));
  const list = options.maxCompanies ? accounts.slice(0, options.maxCompanies) : accounts;

  const candidates: Candidate[] = [];
  let done = 0;

  async function processOne(account: Account): Promise<void> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const query = buildSerperQuery(account.company_name);
      const organic = await serperSearch(query, ctrl.signal);
      for (const hit of organic) {
        const url = hit.link || "";
        if (!url.includes("linkedin.com/in/")) continue;
        const profileTitle = hit.title || "";
        const snippet = hit.snippet || "";
        const blob = `${profileTitle} ${snippet}`;
        if (!matchTitle(blob)) continue;

        const name = extractNameFromLinkedinTitle(profileTitle);
        const role = extractTitleFromLinkedin(profileTitle) || extractTitleFromLinkedin(snippet);
        const titleHit = matchTitle(role || blob);

        candidates.push({
          source: "serper",
          company: account,
          headline: profileTitle,
          snippet,
          url,
          linkedinUrl: url,
          publishedAt: hit.date,
          rawName: name ?? undefined,
          rawTitle: titleHit?.canonical ?? role ?? undefined,
        });
      }
    } catch (err) {
      console.warn(
        `[serper] ${account.company_name}: ${(err as Error).message || "fetch failed"}`
      );
    } finally {
      clearTimeout(timer);
      done++;
      options.onProgress?.(done, list.length);
    }
  }

  const queue = [...list];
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
