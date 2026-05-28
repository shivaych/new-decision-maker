import { loadUniverseFromCsv } from "./universe";
import type { Account } from "./universe";
import { detectFromNews } from "./detect/news";
import { detectFromSerper } from "./detect/serper";
import { extractCandidate } from "./extract";
import { generateOutreach } from "./outreach";
import { appendLeads, makeDedupeKey, readExistingDedupeKeys } from "./sheets";
import { postLeadToSlack, postSummaryToSlack } from "./slack";
import { matchTitle } from "./titles";
import type { Candidate, DetectionSource, Lead } from "./types";

export type RunOptions = {
  source: DetectionSource;
  dryRun?: boolean;
  maxCompanies?: number;
  windowDays?: number;
  accounts?: Account[];
};

export type RunSummary = {
  source: DetectionSource;
  scanned: number;
  candidates: number;
  leads: Lead[];
  alerted: number;
  windowDays: number;
  dryRun: boolean;
  errors: string[];
};

export async function runDetection(opts: RunOptions): Promise<RunSummary> {
  const accounts = opts.accounts ?? (await loadUniverseFromCsv());
  const list = opts.maxCompanies ? accounts.slice(0, opts.maxCompanies) : accounts;
  const windowDays = opts.windowDays ?? Number(process.env.DETECT_WINDOW_DAYS ?? 30);
  const errors: string[] = [];

  let candidates: Candidate[] = [];
  if (opts.source === "news") {
    candidates = await detectFromNews(list, { windowDays });
  } else {
    candidates = await detectFromSerper(list);
  }

  const seen = opts.dryRun ? new Set<string>() : await readExistingDedupeKeys();

  const leads: Lead[] = [];
  for (const c of candidates) {
    try {
      const extracted = await extractCandidate(c);
      if (!extracted.isAppointment) continue;
      if (!extracted.personName || !extracted.title) continue;

      const titleEntry = matchTitle(extracted.title);
      if (!titleEntry) continue;

      const key = makeDedupeKey({
        company: c.company.company_name,
        name: extracted.personName,
        title: titleEntry.canonical,
      });
      if (seen.has(key)) continue;
      seen.add(key);

      const outreach = opts.dryRun
        ? "[dry-run — outreach generation skipped]"
        : await generateOutreach({
            personName: extracted.personName,
            title: titleEntry.canonical,
            company: c.company,
            sourceHeadline: c.headline,
          });

      leads.push({
        detectedAt: new Date().toISOString(),
        source: c.source,
        company: c.company.company_name,
        companyDomain: c.company.company_domain || "",
        companyLinkedin: c.company.linkedin_url || "",
        name: extracted.personName,
        title: titleEntry.canonical,
        seniority: titleEntry.seniority,
        startDateEstimate: extracted.startDateEstimate || "",
        sourceUrl: c.url,
        linkedinUrl: c.linkedinUrl || "",
        outreachMessage: outreach,
        status: "New",
        dedupeKey: key,
      });
    } catch (err) {
      errors.push(`${c.company.company_name}: ${(err as Error).message}`);
    }
  }

  let alerted = 0;
  if (!opts.dryRun && leads.length) {
    try {
      await appendLeads(leads);
    } catch (err) {
      errors.push(`appendLeads: ${(err as Error).message}`);
    }
    for (const lead of leads) {
      try {
        const posted = await postLeadToSlack(lead);
        if (posted) alerted++;
      } catch (err) {
        errors.push(`slack(${lead.name}): ${(err as Error).message}`);
      }
    }
    try {
      await postSummaryToSlack({
        source: opts.source,
        scanned: list.length,
        candidates: candidates.length,
        alerted,
        windowDays,
      });
    } catch {}
  }

  return {
    source: opts.source,
    scanned: list.length,
    candidates: candidates.length,
    leads,
    alerted,
    windowDays,
    dryRun: !!opts.dryRun,
    errors,
  };
}
