import type { Lead } from "./types";

function linkedinSearchUrl(name: string, company: string): string {
  const q = `${name} ${company}`.trim();
  return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(q)}`;
}

function buildBlocks(lead: Lead) {
  const linkedinLink =
    lead.linkedinUrl && lead.linkedinUrl.startsWith("http")
      ? lead.linkedinUrl
      : linkedinSearchUrl(lead.name, lead.company);

  const startLine = lead.startDateEstimate ? `Joined: ${lead.startDateEstimate}` : "Joined: recently";

  return [
    {
      type: "header",
      text: { type: "plain_text", text: `New Decision Maker — ${lead.company}` },
    },
    {
      type: "section",
      fields: [
        { type: "mrkdwn", text: `*Name*\n${lead.name}` },
        { type: "mrkdwn", text: `*Title*\n${lead.title}` },
        { type: "mrkdwn", text: `*Source*\n${lead.source}` },
        { type: "mrkdwn", text: `*${startLine}*` },
      ],
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*Outreach draft*\n>>> ${lead.outreachMessage.replace(/\n/g, "\n>>> ")}`,
      },
    },
    {
      type: "actions",
      elements: [
        {
          type: "button",
          text: { type: "plain_text", text: "Open source" },
          url: lead.sourceUrl || linkedinLink,
        },
        {
          type: "button",
          text: { type: "plain_text", text: "Find on LinkedIn" },
          url: linkedinLink,
        },
      ],
    },
    { type: "divider" },
  ];
}

export async function postLeadToSlack(lead: Lead): Promise<boolean> {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) return false;
  const payload = {
    text: `New decision maker at ${lead.company}: ${lead.name} — ${lead.title}`,
    blocks: buildBlocks(lead),
  };
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Slack webhook ${res.status}: ${body.slice(0, 200)}`);
  }
  return true;
}

export async function postSummaryToSlack(args: {
  source: string;
  scanned: number;
  candidates: number;
  alerted: number;
  windowDays: number;
}): Promise<void> {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) return;
  await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: `Mylynk detect (${args.source}) — scanned ${args.scanned} accounts, ${args.candidates} candidates, ${args.alerted} new leads (window ${args.windowDays}d).`,
    }),
  });
}
