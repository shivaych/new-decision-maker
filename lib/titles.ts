export type TitleEntry = {
  canonical: string;
  aliases: string[];
  seniority: "C" | "VP" | "Director" | "Head";
};

export const RELEVANT_TITLES: TitleEntry[] = [
  {
    canonical: "Chief Human Resources Officer",
    aliases: ["CHRO", "Chief HR Officer", "Group CHRO", "Global CHRO"],
    seniority: "C",
  },
  {
    canonical: "Chief People Officer",
    aliases: ["CPO", "Chief People & Culture Officer", "Chief People and Culture Officer", "Group CPO", "Global CPO"],
    seniority: "C",
  },
  {
    canonical: "Head of Human Resources",
    aliases: ["Head of HR", "Head HR", "Head – HR", "Head of People", "Head People", "Head – People", "Head of People & Culture", "Group Head HR", "Group Head – HR"],
    seniority: "Head",
  },
  {
    canonical: "VP HR",
    aliases: ["VP – HR", "Vice President HR", "Vice President – Human Resources", "VP People", "VP People & Culture", "VP Human Resources", "Senior Vice President HR", "SVP HR", "SVP People", "EVP HR", "EVP People"],
    seniority: "VP",
  },
  {
    canonical: "Director HR",
    aliases: ["Director – HR", "Director of Human Resources", "Director People", "Director – People", "Director People Operations", "Director Human Resources"],
    seniority: "Director",
  },
  {
    canonical: "Head of Talent Acquisition",
    aliases: ["Head of TA", "Head – Talent Acquisition", "Head Talent", "Head of Talent", "Director Talent Acquisition", "VP Talent Acquisition", "VP Talent"],
    seniority: "Head",
  },
  {
    canonical: "Head of Learning & Development",
    aliases: ["Head of L&D", "Head L&D", "Head Learning and Development", "Head of Learning", "Director L&D", "VP L&D", "VP Learning & Development"],
    seniority: "Head",
  },
  {
    canonical: "Head of Total Rewards",
    aliases: ["Head of Compensation", "Head Total Rewards", "Head Compensation & Benefits", "Director Compensation & Benefits", "Director Total Rewards", "VP Total Rewards", "VP Compensation & Benefits"],
    seniority: "Head",
  },
  {
    canonical: "Head of HRBP",
    aliases: ["Head HRBP", "Head of HR Business Partners", "HR Business Partner Lead", "Lead HRBP", "Senior HRBP"],
    seniority: "Head",
  },
  {
    canonical: "Head of Diversity, Equity & Inclusion",
    aliases: ["Head of DEI", "Head of D&I", "Head Diversity", "Director DEI", "VP DEI", "Chief Diversity Officer", "CDO"],
    seniority: "Head",
  },
  {
    canonical: "Head of Employee Experience",
    aliases: ["Head Employee Experience", "Head of EX", "Director Employee Experience", "VP Employee Experience", "Head of Employee Engagement", "Head of Engagement"],
    seniority: "Head",
  },
  {
    canonical: "Head of Culture",
    aliases: ["Head Culture", "Director Culture", "VP Culture", "Head of People Culture"],
    seniority: "Head",
  },
];

export function allTitleStrings(): string[] {
  const out = new Set<string>();
  for (const t of RELEVANT_TITLES) {
    out.add(t.canonical);
    for (const a of t.aliases) out.add(a);
  }
  return [...out];
}

const NORMALIZE_RE = /[^a-z0-9& ]+/g;

export function normalizeTitle(input: string): string {
  return input
    .toLowerCase()
    .replace(/–|—/g, "-")
    .replace(NORMALIZE_RE, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchTitle(rawTitle: string): TitleEntry | null {
  const t = normalizeTitle(rawTitle);
  for (const entry of RELEVANT_TITLES) {
    const candidates = [entry.canonical, ...entry.aliases].map(normalizeTitle);
    if (candidates.some((c) => t.includes(c) || c.includes(t))) {
      return entry;
    }
  }
  const keywordHits = [
    "chro",
    "cpo",
    "chief human resources",
    "chief people",
    "chief diversity officer",
    "head of hr",
    "head hr",
    "head of human resources",
    "head of people",
    "head people",
    "vp hr",
    "vp people",
    "svp hr",
    "evp hr",
    "vice president hr",
    "vice president human resources",
    "vice president people",
    "director hr",
    "director people",
    "director human resources",
    "head of talent",
    "head of l&d",
    "head of learning",
    "head of total rewards",
    "head of compensation",
    "head of dei",
    "head of d&i",
    "head of diversity",
    "head of employee experience",
    "head of engagement",
    "head hrbp",
    "head of hrbp",
    "hr business partner",
  ];
  if (keywordHits.some((k) => t.includes(k))) {
    return RELEVANT_TITLES[0];
  }
  return null;
}

export function buildTitleQueryFragment(): string {
  return allTitleStrings()
    .map((s) => `"${s}"`)
    .join(" OR ");
}
