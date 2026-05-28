import { google, type sheets_v4 } from "googleapis";
import type { Lead } from "./types";

const LEADS_TAB = "Leads";
const LEADS_HEADER = [
  "detected_at",
  "source",
  "company",
  "company_domain",
  "company_linkedin",
  "name",
  "title",
  "seniority",
  "start_date_estimate",
  "source_url",
  "linkedin_url",
  "outreach_message",
  "status",
  "dedupe_key",
] as const;

function loadServiceAccount(): { client_email: string; private_key: string } {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_KEY is not set");
  let text = raw.trim();
  if (!text.startsWith("{")) {
    try {
      text = Buffer.from(text, "base64").toString("utf8");
    } catch {
      throw new Error("GOOGLE_SERVICE_ACCOUNT_KEY is neither JSON nor base64 JSON");
    }
  }
  const parsed = JSON.parse(text) as { client_email: string; private_key: string };
  if (!parsed.client_email || !parsed.private_key) {
    throw new Error("Service account JSON missing client_email or private_key");
  }
  return { ...parsed, private_key: parsed.private_key.replace(/\\n/g, "\n") };
}

function getSheets(): sheets_v4.Sheets {
  const creds = loadServiceAccount();
  const auth = new google.auth.JWT({
    email: creds.client_email,
    key: creds.private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  return google.sheets({ version: "v4", auth });
}

function sheetId(): string {
  const id = process.env.GOOGLE_SHEET_ID;
  if (!id) throw new Error("GOOGLE_SHEET_ID is not set");
  return id;
}

async function ensureLeadsTab(sheets: sheets_v4.Sheets, spreadsheetId: string): Promise<void> {
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const exists = meta.data.sheets?.some((s) => s.properties?.title === LEADS_TAB);
  if (!exists) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [{ addSheet: { properties: { title: LEADS_TAB } } }],
      },
    });
  }
  const headerRange = `${LEADS_TAB}!A1:${columnLetter(LEADS_HEADER.length)}1`;
  const current = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: headerRange,
  });
  const row = current.data.values?.[0] || [];
  if (row.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: headerRange,
      valueInputOption: "RAW",
      requestBody: { values: [LEADS_HEADER as unknown as string[]] },
    });
  }
}

function columnLetter(n: number): string {
  let s = "";
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export async function readExistingDedupeKeys(): Promise<Set<string>> {
  const sheets = getSheets();
  const spreadsheetId = sheetId();
  await ensureLeadsTab(sheets, spreadsheetId);
  const range = `${LEADS_TAB}!N2:N`;
  const res = await sheets.spreadsheets.values.get({ spreadsheetId, range });
  const out = new Set<string>();
  for (const row of res.data.values || []) {
    const k = (row[0] || "").toString().trim();
    if (k) out.add(k);
  }
  return out;
}

function leadToRow(lead: Lead): string[] {
  return [
    lead.detectedAt,
    lead.source,
    lead.company,
    lead.companyDomain,
    lead.companyLinkedin,
    lead.name,
    lead.title,
    lead.seniority,
    lead.startDateEstimate,
    lead.sourceUrl,
    lead.linkedinUrl,
    lead.outreachMessage,
    lead.status,
    lead.dedupeKey,
  ];
}

export async function appendLeads(leads: Lead[]): Promise<void> {
  if (leads.length === 0) return;
  const sheets = getSheets();
  const spreadsheetId = sheetId();
  await ensureLeadsTab(sheets, spreadsheetId);
  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${LEADS_TAB}!A:N`,
    valueInputOption: "RAW",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: leads.map(leadToRow) },
  });
}

export function makeDedupeKey(opts: {
  company: string;
  name: string;
  title: string;
}): string {
  return [opts.company, opts.name, opts.title]
    .map((s) => s.toLowerCase().trim().replace(/\s+/g, " "))
    .join("|");
}
