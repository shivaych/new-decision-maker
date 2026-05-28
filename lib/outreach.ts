import { getOpenAI, MODELS } from "./openai";
import type { Account } from "./universe";

export type OutreachInput = {
  personName: string;
  title: string;
  company: Account;
  sourceHeadline: string;
};

const SYSTEM = `You write short, warm, non-salesy LinkedIn DMs for Mylynk.ai outreach.

Mylynk.ai is an AI-native HR decision intelligence platform that helps senior HR leaders make faster, defensible talent decisions (hiring, comp, promotions, attrition) using their existing data.

Write a 3-line message:
1. A specific congrats on the new role (mention company by name).
2. One sharp reason new HR leaders care about Mylynk in their first 90 days — tie to a credible angle (defensible decisions, ramp speed, compliance for BFSI if relevant).
3. A soft ask: 15-min intro call.

Rules:
- Plain text, no emojis, no exclamation marks.
- Max 60 words total.
- No "I hope this finds you well" filler.
- Use the person's first name only.`;

export async function generateOutreach(input: OutreachInput): Promise<string> {
  const openai = getOpenAI();
  const isBfsi = /bank|insur|finance|nbfc|mfi|loan|capital/i.test(
    `${input.company.sub_vertical || ""} ${input.company.regulatory_body || ""}`
  );

  const resp = await openai.chat.completions.create({
    model: MODELS.fast,
    temperature: 0.4,
    messages: [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `Person: ${input.personName}
Title: ${input.title}
Company: ${input.company.company_name}${isBfsi ? " (BFSI regulated)" : ""}
Source signal: ${input.sourceHeadline}`,
      },
    ],
  });
  return resp.choices[0]?.message?.content?.trim() || "";
}
