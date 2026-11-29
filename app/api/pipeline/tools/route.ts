import { NextRequest, NextResponse } from "next/server";
import { addNextTools } from "../../../../lib/pipeline/generateTool";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  return !!secret && req.headers.get("authorization") === `Bearer ${secret}`;
}

// GET for schedulers, POST for manual runs.
async function handle(req: NextRequest) {
  if (!isAuthorized(req)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await addNextTools(Math.min(Number(req.nextUrl.searchParams.get("count")) || 1, 2)));
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
export const GET = handle;
export const POST = handle;
