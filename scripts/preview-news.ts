import "./_env";
import { loadUniverseFromCsv } from "../lib/universe";
import { detectFromNews } from "../lib/detect/news";

async function main() {
  const maxArg = process.argv.find((a) => a.startsWith("--max="));
  const max = maxArg ? Number(maxArg.split("=")[1]) : 20;
  const windowArg = process.argv.find((a) => a.startsWith("--window="));
  const windowDays = windowArg ? Number(windowArg.split("=")[1]) : 30;

  const accounts = (await loadUniverseFromCsv()).slice(0, max);
  console.log(`Scanning ${accounts.length} accounts, window ${windowDays}d...\n`);

  let done = 0;
  const candidates = await detectFromNews(accounts, {
    windowDays,
    onProgress: (d, total) => {
      done = d;
      if (d % 5 === 0 || d === total) {
        process.stdout.write(`  progress: ${d}/${total}\r`);
      }
    },
  });
  console.log(`\n  scanned: ${done} / candidates: ${candidates.length}\n`);

  for (const c of candidates) {
    console.log(`[${c.company.company_name}]`);
    console.log(`  pub:   ${c.publishedAt}`);
    console.log(`  title: ${c.headline}`);
    if (c.snippet) console.log(`  desc:  ${c.snippet.slice(0, 200)}`);
    console.log(`  url:   ${c.url}`);
    console.log(`  match: ${c.rawTitle || "(unknown)"}`);
    console.log("");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
