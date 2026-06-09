// PM2 config — New Decision Maker.
// Three processes:
//   1) new-decision-maker-web    — always-on Next.js dashboard on :3002, fronted
//      by Nginx at http://<server>/decision-maker (NEXT_BASE_PATH set at build).
//   2) new-decision-maker-daily  — `npm run detect:news` daily 03:30 UTC
//      (= Vercel cron /api/cron/daily -> runDetection({source:"news"})).
//   3) new-decision-maker-weekly — `npm run detect:serper` at 04:00 UTC on the
//      6th & 21st (= Vercel cron /api/cron/weekly -> runDetection({source:"serper"})).
module.exports = {
  apps: [
    {
      name: "new-decision-maker-web",
      cwd: __dirname,
      script: "node_modules/.bin/next",
      args: "start -p 3002",
      autorestart: true,
      time: true,
      max_memory_restart: "768M",
      env: {
        NODE_ENV: "production",
        PORT: "3002",
        NEXT_BASE_PATH: "/decision-maker",
      },
    },
    {
      name: "new-decision-maker-daily",
      cwd: __dirname,
      script: "npm",
      args: "run detect:news",
      autorestart: false,
      cron_restart: "30 3 * * *",
      time: true,
      max_memory_restart: "768M",
      env: { NODE_ENV: "production", TZ: "UTC" },
    },
    {
      name: "new-decision-maker-weekly",
      cwd: __dirname,
      script: "npm",
      args: "run detect:serper",
      autorestart: false,
      cron_restart: "0 4 6,21 * *",
      time: true,
      max_memory_restart: "768M",
      env: { NODE_ENV: "production", TZ: "UTC" },
    },
  ],
};
