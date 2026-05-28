import "./_env";
import { google } from "googleapis";
import { loadUniverseFromCsv } from "../lib/universe";

const UNIVERSE_TAB = "Universe Accounts";

function loadServiceAccount() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_KEY not set");
  let text = raw.trim();
  if (!text.startsWith("{")) text = Buffer.from(text, "base64").toString("utf8");
  const parsed = JSON.parse(text);
  return { ...parsed, private_key: parsed.private_key.replace(/\\n/g, "\n") };
}

async function main() {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  if (!sheetId) throw new Error("GOOGLE_SHEET_ID not set");

  const accounts = await loadUniverseFromCsv();
  console.log(`Loaded ${accounts.length} accounts from CSV`);

  const creds = loadServiceAccount();
  const auth = new google.auth.JWT({
    email: creds.client_email,
    key: creds.private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const sheets = google.sheets({ version: "v4", auth });

  const meta = await sheets.spreadsheets.get({ spreadsheetId: sheetId });
  const exists = meta.data.sheets?.some((s) => s.properties?.title === UNIVERSE_TAB);
  if (!exists) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: sheetId,
      requestBody: { requests: [{ addSheet: { properties: { title: UNIVERSE_TAB } } }] },
    });
    console.log(`Created tab "${UNIVERSE_TAB}"`);
  }

  const header = [
    "company_name",
    "company_domain",
    "linkedin_url",
    "sub_vertical",
    "hq_city",
    "employee_count",
    "revenue_inr_cr",
    "listed_unlisted",
    "regulatory_body",
    "data_source",
    "tech_stack_signals",
    "hiring_signals",
  ];
  const rows = accounts.map((a) => [
    a.company_name,
    a.company_domain,
    a.linkedin_url,
    a.sub_vertical || "",
    a.hq_city || "",
    a.employee_count || "",
    a.revenue_inr_cr || "",
    a.listed_unlisted || "",
    a.regulatory_body || "",
    a.data_source || "",
    a.tech_stack_signals || "",
    a.hiring_signals || "",
  ]);

  await sheets.spreadsheets.values.clear({
    spreadsheetId: sheetId,
    range: `${UNIVERSE_TAB}!A:L`,
  });
  await sheets.spreadsheets.values.update({
    spreadsheetId: sheetId,
    range: `${UNIVERSE_TAB}!A1`,
    valueInputOption: "RAW",
    requestBody: { values: [header, ...rows] },
  });
  console.log(`Wrote ${rows.length} rows to "${UNIVERSE_TAB}".`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
