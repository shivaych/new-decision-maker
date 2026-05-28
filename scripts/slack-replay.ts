import "./_env";
import { google } from "googleapis";
import { postLeadToSlack } from "../lib/slack";
import type { Lead } from "../lib/types";

function loadServiceAccount() {
  const raw = (process.env.GOOGLE_SERVICE_ACCOUNT_KEY || "").trim();
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_KEY not set");
  const text = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  const parsed = JSON.parse(text);
  return { ...parsed, private_key: parsed.private_key.replace(/\\n/g, "\n") };
}

async function main() {
  const limit = Number(process.argv.find((a) => a.startsWith("--limit="))?.split("=")[1] || "2");
  const c = loadServiceAccount();
  const auth = new google.auth.JWT({
    email: c.client_email,
    key: c.private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
  const sheets = google.sheets({ version: "v4", auth });
  const r = await sheets.spreadsheets.values.get({
    spreadsheetId: process.env.GOOGLE_SHEET_ID!,
    range: "Leads!A2:N",
  });
  const rows = r.data.values || [];
  console.log(`Found ${rows.length} leads in sheet`);
  const slice = rows.slice(-limit);
  for (const row of slice) {
    const lead: Lead = {
      detectedAt: row[0] || "",
      source: (row[1] || "news") as Lead["source"],
      company: row[2] || "",
      companyDomain: row[3] || "",
      companyLinkedin: row[4] || "",
      name: row[5] || "",
      title: row[6] || "",
      seniority: row[7] || "",
      startDateEstimate: row[8] || "",
      sourceUrl: row[9] || "",
      linkedinUrl: row[10] || "",
      outreachMessage: row[11] || "",
      status: "New",
      dedupeKey: row[13] || "",
    };
    const posted = await postLeadToSlack(lead);
    console.log(`  ${lead.company} — ${lead.name}: posted=${posted}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
