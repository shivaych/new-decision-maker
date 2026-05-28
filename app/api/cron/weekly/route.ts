import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/auth";
import { runDetection } from "@/lib/pipeline";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const summary = await runDetection({ source: "serper" });
  return NextResponse.json(summary);
}

export const POST = GET;
