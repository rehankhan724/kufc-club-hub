import { NextRequest, NextResponse } from "next/server";
import { getDb, makeId } from "@/lib/db";

export async function GET(req: NextRequest) {
  const date = req.nextUrl.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
  const group = req.nextUrl.searchParams.get("group") ?? "ALL";
  const db = await getDb();

  const records =
    group === "ALL"
      ? await db
          .prepare(
            `SELECT a.*, p.name as player_name, p.jersey_number, p.position
             FROM attendance a
             JOIN players p ON p.id = a.player_id
             WHERE a.session_date = ?
             ORDER BY p.group_tier ASC, p.jersey_number ASC`
          )
          .all(date)
      : await db
          .prepare(
            `SELECT a.*, p.name as player_name, p.jersey_number, p.position
             FROM attendance a
             JOIN players p ON p.id = a.player_id
             WHERE a.session_date = ? AND a.group_tier = ?
             ORDER BY p.jersey_number ASC`
          )
          .all(date, group);

  const historySummary = await db
    .prepare(
      `SELECT session_date, session_type,
              COUNT(*) as total,
              SUM(CASE WHEN status = 'PRESENT' THEN 1 ELSE 0 END) as present,
              SUM(CASE WHEN status = 'LATE' THEN 1 ELSE 0 END) as late,
              SUM(CASE WHEN status = 'ABSENT' THEN 1 ELSE 0 END) as absent,
              SUM(CASE WHEN status = 'INJURED' THEN 1 ELSE 0 END) as injured
       FROM attendance
       GROUP BY session_date, session_type
       ORDER BY session_date DESC
       LIMIT 14`
    )
    .all();

  return NextResponse.json({ date, records, historySummary });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { entries } = body as {
    entries?: Array<{
      player_id: string;
      session_date: string;
      session_type: "PRACTICE" | "MATCH";
      group_tier: "A" | "B" | "C";
      status: "PRESENT" | "ABSENT" | "LATE" | "INJURED";
      note?: string;
    }>;
  };

  if (!entries || !Array.isArray(entries) || entries.length === 0) {
    return NextResponse.json({ error: "No attendance entries provided" }, { status: 400 });
  }

  const db = await getDb();
  const sql = `
    INSERT INTO attendance (id, player_id, session_date, session_type, group_tier, status, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(player_id, session_date, session_type) DO UPDATE SET
      status = excluded.status,
      group_tier = excluded.group_tier,
      note = excluded.note
  `;

  await db.batch(
    entries.map((e) => ({
      sql,
      args: [
        makeId("ATT"),
        e.player_id,
        e.session_date,
        e.session_type,
        e.group_tier,
        e.status,
        e.note ?? "",
      ],
    }))
  );

  return NextResponse.json({ saved: entries.length });
}
