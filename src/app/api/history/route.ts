import { NextRequest, NextResponse } from "next/server";
import { getDb, makeId } from "@/lib/db";

export async function GET() {
  const db = await getDb();
  const milestones = await db.prepare("SELECT * FROM history_milestones ORDER BY year ASC").all();
  return NextResponse.json({ milestones });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await getDb();
  const id = makeId("HIS");

  await db
    .prepare(
      `INSERT INTO history_milestones (id, year, title, subtitle, description, club_code, highlight_badge)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      body.year ?? "2026",
      body.title ?? "Club Milestone",
      body.subtitle ?? "",
      body.description ?? "",
      body.club_code ?? "BOTH",
      body.highlight_badge ?? "MILESTONE"
    );

  const created = await db.prepare("SELECT * FROM history_milestones WHERE id = ?").get(id);
  return NextResponse.json({ milestone: created }, { status: 201 });
}
