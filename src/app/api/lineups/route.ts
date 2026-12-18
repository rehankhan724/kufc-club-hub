import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = await getDb();
  const lineup = await db.prepare("SELECT * FROM lineups ORDER BY updated_at DESC LIMIT 1").get();
  return NextResponse.json({ lineup });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await getDb();
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO lineups (id, match_title, format, formation, slots_json, updated_at)
       VALUES ('LNP-01', ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         match_title = excluded.match_title,
         format = excluded.format,
         formation = excluded.formation,
         slots_json = excluded.slots_json,
         updated_at = excluded.updated_at`
    )
    .run(
      body.match_title ?? "Matchday Lineup",
      body.format ?? "5v5",
      body.formation ?? "1-2-1 Diamond",
      JSON.stringify(body.slots ?? []),
      now
    );

  const lineup = await db.prepare("SELECT * FROM lineups WHERE id = 'LNP-01'").get();
  return NextResponse.json({ lineup });
}
