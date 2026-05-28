import { readFile } from "node:fs/promises";
import path from "node:path";
import Papa from "papaparse";

export type Account = {
  company_name: string;
  company_domain: string;
  linkedin_url: string;
  sub_vertical?: string;
  hq_city?: string;
  employee_count?: string;
  revenue_inr_cr?: string;
  listed_unlisted?: string;
  regulatory_body?: string;
  data_source?: string;
  tech_stack_signals?: string;
  hiring_signals?: string;
  poc_name?: string;
  poc_position?: string;
};

export function defaultCsvPath(): string {
  return (
    process.env.UNIVERSE_CSV_PATH ||
    path.join(process.cwd(), "data", "Universal_Sheet - Contacts sheet.csv")
  );
}

export async function loadUniverseFromCsv(csvPath = defaultCsvPath()): Promise<Account[]> {
  const raw = await readFile(csvPath, "utf8");
  const parsed = Papa.parse<Record<string, string>>(raw, {
    header: true,
    skipEmptyLines: true,
  });
  if (parsed.errors.length) {
    console.warn(`[universe] CSV parse warnings: ${parsed.errors.length}`);
  }
  const out: Account[] = [];
  for (const row of parsed.data) {
    const company_name = (row["company_name"] || "").trim();
    if (!company_name) continue;
    out.push({
      company_name,
      company_domain: (row["company_domain"] || "").trim(),
      linkedin_url: (row["linkedin_url"] || "").trim(),
      sub_vertical: row["sub_vertical"]?.trim(),
      hq_city: row["hq_city"]?.trim(),
      employee_count: row["employee_count"]?.trim(),
      revenue_inr_cr: row["revenue_inr_cr"]?.trim(),
      listed_unlisted: row["listed_unlisted"]?.trim(),
      regulatory_body: row["regulatory_body"]?.trim(),
      data_source: row["data_source"]?.trim(),
      tech_stack_signals: row["tech_stack_signals"]?.trim(),
      hiring_signals: row["hiring_signals"]?.trim(),
      poc_name: row["POC Name"]?.trim(),
      poc_position: row["POC Position"]?.trim(),
    });
  }
  const seen = new Set<string>();
  return out.filter((a) => {
    const key = a.company_name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function shortCompanyName(name: string): string {
  return name
    .replace(/\b(Limited|Ltd\.?|Company|Co\.?|Corporation|Corp\.?|Inc\.?|Pvt\.?|Private)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}
