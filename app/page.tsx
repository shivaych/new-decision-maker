export default function Home() {
  return (
    <main>
      <h1>Mylynk — New Decision Maker Alert</h1>
      <p>This is the background-only service. Endpoints:</p>
      <ul>
        <li><code>POST /api/cron/daily</code> — Layer 1 (Google News RSS)</li>
        <li><code>POST /api/cron/weekly</code> — Layer 2 (Serper API)</li>
        <li><code>POST /api/trigger?layer=news|serper&amp;dry=1</code> — manual run</li>
      </ul>
    </main>
  );
}
