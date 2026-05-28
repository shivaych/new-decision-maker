import "./_env";
import { runDetection } from "../lib/pipeline";

async function main() {
  const dry = process.argv.includes("--dry");
  const maxArg = process.argv.find((a) => a.startsWith("--max="));
  const max = maxArg ? Number(maxArg.split("=")[1]) : undefined;
  const windowArg = process.argv.find((a) => a.startsWith("--window="));
  const windowDays = windowArg ? Number(windowArg.split("=")[1]) : undefined;

  console.log(
    `[run-detect-news] starting (dry=${dry}, max=${max ?? "all"}, window=${windowDays ?? "default"})`
  );
  const summary = await runDetection({
    source: "news",
    dryRun: dry,
    maxCompanies: max,
    windowDays,
  });
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
