import { NextResponse, type NextRequest } from "next/server";
import { runDetection } from "@/lib/pipeline";
import type { DetectionSource } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const layerParam = (searchParams.get("layer") || "news") as DetectionSource;
  const source: DetectionSource = layerParam === "serper" ? "serper" : "news";
  const dry = searchParams.get("dry") === "1" || searchParams.get("dryRun") === "1";
  const max = Number(searchParams.get("max") || "") || undefined;
  const windowDays = Number(searchParams.get("window") || "") || undefined;

  const summary = await runDetection({ source, dryRun: dry, maxCompanies: max, windowDays });
  return NextResponse.json(summary);
}
