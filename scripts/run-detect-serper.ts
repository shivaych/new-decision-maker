import "./_env";
import { runDetection } from "../lib/pipeline";

async function main() {
  const dry = process.argv.includes("--dry");
  const maxArg = process.argv.find((a) => a.startsWith("--max="));
  const max = maxArg ? Number(maxArg.split("=")[1]) : undefined;

  console.log(`[run-detect-serper] starting (dry=${dry}, max=${max ?? "all"})`);
  const summary = await runDetection({
    source: "serper",
    dryRun: dry,
    maxCompanies: max,
  });
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
