import "./_env";
import { spawn } from "node:child_process";

const KEYS = [
  "SERPER_API_KEY",
  "OPENAI_API_KEY",
  "GOOGLE_SHEET_ID",
  "GOOGLE_SERVICE_ACCOUNT_KEY",
  "DETECT_WINDOW_DAYS",
  "SLACK_WEBHOOK_URL",
];

const TARGETS = ["production", "preview", "development"];

function vercelEnvAdd(name: string, target: string, value: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("vercel", ["env", "add", name, target], {
      stdio: ["pipe", "inherit", "inherit"],
      shell: true,
    });
    child.stdin.write(value);
    child.stdin.end();
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`vercel env add ${name} ${target} → exit ${code}`));
    });
  });
}

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith("--only="));
  const only = onlyArg ? onlyArg.split("=")[1].split(",") : null;

  for (const key of KEYS) {
    if (only && !only.includes(key)) continue;
    const v = process.env[key];
    if (!v) {
      console.log(`SKIP ${key} (not set in env)`);
      continue;
    }
    for (const t of TARGETS) {
      console.log(`PUSH ${key} → ${t}`);
      try {
        await vercelEnvAdd(key, t, v);
      } catch (err) {
        console.warn(`  ${(err as Error).message}`);
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
