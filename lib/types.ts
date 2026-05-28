import type { Account } from "./universe";

export type DetectionSource = "news" | "serper";

export type Candidate = {
  source: DetectionSource;
  company: Account;
  rawTitle?: string;
  rawName?: string;
  headline: string;
  snippet?: string;
  url: string;
  publishedAt?: string;
  linkedinUrl?: string;
};

export type Lead = {
  detectedAt: string;
  source: DetectionSource;
  company: string;
  companyDomain: string;
  companyLinkedin: string;
  name: string;
  title: string;
  seniority: string;
  startDateEstimate: string;
  sourceUrl: string;
  linkedinUrl: string;
  outreachMessage: string;
  status: "New";
  dedupeKey: string;
};
