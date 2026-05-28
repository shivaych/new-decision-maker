import "./_env";
import { google } from "googleapis";

function loadServiceAccount() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_KEY!;
  let text = raw.trim();
  if (!text.startsWith("{")) {
    text = Buffer.from(text, "base64").toString("utf8");
  }
  const parsed = JSON.parse(text);
  return { ...parsed, private_key: parsed.private_key.replace(/\\n/g, "\n") };
}

async function main() {
  const creds = loadServiceAccount();
  const auth = new google.auth.JWT({
    email: creds.client_email,
    key: creds.private_key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const sheets = google.sheets({ version: "v4", auth });
  const spreadsheetId = process.env.GOOGLE_SHEET_ID!;

  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  console.log("Tabs:", meta.data.sheets?.map((s) => s.properties?.title));

  const leads = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: "Leads!A1:N",
  });
  const rows = leads.data.values || [];
  console.log(`\nLeads tab has ${rows.length} rows (incl header).`);
  for (const row of rows.slice(0, 20)) {
    console.log(row.slice(0, 8).join(" | "));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
