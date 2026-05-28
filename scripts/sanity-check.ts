import "./_env";
import { loadUniverseFromCsv, shortCompanyName } from "../lib/universe";
import { allTitleStrings, matchTitle } from "../lib/titles";
import { newsRssUrl } from "../lib/detect/news";

async function main() {
  const accounts = await loadUniverseFromCsv();
  console.log(`Universe accounts loaded: ${accounts.length}`);
  console.log("First 3 short-name normalizations:");
  for (const a of accounts.slice(0, 3)) {
    console.log(`  ${a.company_name}  →  ${shortCompanyName(a.company_name)}`);
  }

  console.log(`\nRelevant title variants: ${allTitleStrings().length}`);
  const probes = [
    "Chief Human Resources Officer",
    "CHRO",
    "VP – HR",
    "Director of Engineering",
    "Head of Marketing",
  ];
  for (const p of probes) {
    const m = matchTitle(p);
    console.log(`  ${p.padEnd(34)} → ${m ? m.canonical : "(no match)"}`);
  }

  console.log(`\nSample Google News RSS URL:`);
  console.log(`  ${newsRssUrl(accounts[0].company_name)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
