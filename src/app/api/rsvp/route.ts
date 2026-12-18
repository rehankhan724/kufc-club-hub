import { NextRequest, NextResponse } from "next/server";
import { getDb, makeId } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  const today = new Date().toISOString().slice(0, 10);
  const db = await getDb();

  const rsvps = await db
    .prepare(
      "SELECT user_id, user_name, status, updated_at FROM daily_rsvps WHERE rsvp_date = ? ORDER BY updated_at DESC"
    )
    .all<{ user_id: string; user_name: string; status: string; updated_at: string }>(today);

  const goingList = rsvps.filter((r) => r.status === "GOING");
  const myStatus = session
    ? rsvps.find((r) => r.user_id === session.userId)?.status || null
    : null;

  return NextResponse.json({
    date: today,
    goingCount: goingList.length,
    goingList,
    myStatus,
  });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = await req.json();
  const status = body.status === "SKIP" ? "SKIP" : "GOING";
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();
  const db = await getDb();

  await db
    .prepare(
      `INSERT INTO daily_rsvps (id, user_id, user_name, rsvp_date, status, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, rsvp_date) DO UPDATE SET
         user_name = excluded.user_name,
         status = excluded.status,
         updated_at = excluded.updated_at`
    )
    .run(makeId("RSVP"), session.userId, session.name, today, status, now);

  const countRow = await db
    .prepare("SELECT COUNT(*) as cnt FROM daily_rsvps WHERE rsvp_date = ? AND status = 'GOING'")
    .get<{ cnt: number }>(today);

  return NextResponse.json({ myStatus: status, goingCount: Number(countRow?.cnt ?? 0) });
}
