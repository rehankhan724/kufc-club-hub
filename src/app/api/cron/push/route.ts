import { NextResponse } from "next/server";
import { dispatchDueScheduledPushes } from "@/lib/push";

export async function GET() {
  const dispatched = await dispatchDueScheduledPushes();
  return NextResponse.json({ ok: true, dispatched });
}
