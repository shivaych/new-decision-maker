import { getOpenAI, MODELS } from "./openai";
import { matchTitle, RELEVANT_TITLES } from "./titles";
import type { Candidate } from "./types";

export type Extracted = {
  isAppointment: boolean;
  personName: string | null;
  title: string | null;
  startDateEstimate: string | null;
  confidence: "high" | "medium" | "low";
  reason: string;
};

const SYSTEM = `You extract structured facts from short news headlines and LinkedIn search snippets about senior HR / People leadership appointments in India.

You will be given a TARGET COMPANY. The text may mention multiple companies — be strict that the appointment must be AT THE TARGET COMPANY (or a clearly-named subsidiary/group entity). If the text describes an appointment at a DIFFERENT company that merely mentions the target company in passing (e.g. "before joining X, she worked at <target>"), return isAppointment: false.

Return STRICT JSON with these fields:
{
  "isAppointment": boolean,
  "personName": string | null,
  "title": string | null,
  "startDateEstimate": string | null,
  "confidence": "high" | "medium" | "low",
  "reason": string
}

Rules:
- isAppointment is true ONLY if a specific person joined / was appointed / was named to a senior HR role AT THE TARGET COMPANY.
- The role must be senior HR / People (CHRO, CPO, Head/VP/Director of HR, People, Talent, L&D, Total Rewards). Other roles → false.
- personName must be a real person, not a company or role.
- title should be the role title (e.g. "Chief Human Resources Officer", "VP HR").
- startDateEstimate: ISO date if explicit; otherwise null. Do not invent.
- confidence "high" only if both name, title, AND target-company are explicit in the text.
- Output ONLY the JSON object, no prose.`;

function quickHeuristicExtract(c: Candidate): Extracted | null {
  if (c.source !== "serper") return null;
  if (!c.rawName) return null;
  const title = c.rawTitle || null;
  const matched = title ? matchTitle(title) : null;
  if (!matched) return null;
  return {
    isAppointment: true,
    personName: c.rawName,
    title: matched.canonical,
    startDateEstimate: null,
    confidence: "medium",
    reason: "Serper hit with parseable name + matched title",
  };
}

export async function extractCandidate(c: Candidate): Promise<Extracted> {
  const heuristic = quickHeuristicExtract(c);
  if (heuristic && heuristic.confidence === "high") return heuristic;

  const text = [c.headline, c.snippet].filter(Boolean).join("\n");
  const known = RELEVANT_TITLES.map((t) => t.canonical).join(", ");

  const openai = getOpenAI();
  const resp = await openai.chat.completions.create({
    model: MODELS.fast,
    response_format: { type: "json_object" },
    temperature: 0,
    messages: [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `TARGET COMPANY: ${c.company.company_name}
Source: ${c.source}
Known target titles (one of these or close variant): ${known}

Text:
"""
${text}
"""

Reminder: only return isAppointment: true if the person joined the TARGET COMPANY specifically.`,
      },
    ],
  });

  const raw = resp.choices[0]?.message?.content?.trim() || "{}";
  try {
    const parsed = JSON.parse(raw) as Extracted;
    if (heuristic && !parsed.personName) parsed.personName = heuristic.personName;
    if (heuristic && !parsed.title) parsed.title = heuristic.title;
    return parsed;
  } catch {
    return {
      isAppointment: false,
      personName: heuristic?.personName ?? null,
      title: heuristic?.title ?? null,
      startDateEstimate: null,
      confidence: "low",
      reason: `Failed to parse model output: ${raw.slice(0, 120)}`,
    };
  }
}
