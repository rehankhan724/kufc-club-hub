import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";

const createTournamentSchema = z.object({
  title: z.string().min(3),
  kind: z.enum(["HOSTED", "AWAY_TOUR"]),
  club_code: z.enum(["KUFC"]).default("KUFC"),
  city: z.string().min(2),
  venue: z.string().min(2),
  start_date: z.string().min(4),
  end_date: z.string().min(4),
  status: z.enum(["UPCOMING", "ONGOING", "COMPLETED"]).default("UPCOMING"),
  result_summary: z.string().optional().default("Squad Confirmed"),
  travel_info: z.string().optional().default(""),
  checklist: z.array(z.string()).optional().default(["Match Kit", "Shin Guards", "Club ID Card"]),
  squad_ids: z.array(z.string()).optional().default([]),
  banner_note: z.string().optional().default(""),
});

export async function GET() {
  const db = await getDb();
  const [tournaments, matches] = await Promise.all([
    db
      .prepare(
        `SELECT * FROM tournaments
         ORDER BY CASE status WHEN 'ONGOING' THEN 0 WHEN 'UPCOMING' THEN 1 ELSE 2 END, start_date DESC`
      )
      .all(),
    db.prepare("SELECT * FROM tournament_matches ORDER BY match_date ASC, match_time ASC").all(),
  ]);

  return NextResponse.json({ tournaments, matches });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = createTournamentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid tournament data", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const db = await getDb();
  const id = makeId("TRN");
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO tournaments (
        id, title, kind, club_code, city, venue, start_date, end_date, status,
        result_summary, travel_info, checklist_json, squad_ids_json, banner_note, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      d.title,
      d.kind,
      d.club_code,
      d.city,
      d.venue,
      d.start_date,
      d.end_date,
      d.status,
      d.result_summary,
      d.travel_info,
      JSON.stringify(d.checklist),
      JSON.stringify(d.squad_ids),
      d.banner_note,
      now
    );

  const created = await db.prepare("SELECT * FROM tournaments WHERE id = ?").get(id);
  return NextResponse.json({ tournament: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, status, result_summary, squad_ids } = body as {
    id?: string;
    status?: string;
    result_summary?: string;
    squad_ids?: string[];
  };
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = await getDb();
  if (status) {
    await db.prepare("UPDATE tournaments SET status = ? WHERE id = ?").run(status, id);
  }
  if (result_summary !== undefined) {
    await db
      .prepare("UPDATE tournaments SET result_summary = ? WHERE id = ?")
      .run(result_summary, id);
  }
  if (squad_ids) {
    await db
      .prepare("UPDATE tournaments SET squad_ids_json = ? WHERE id = ?")
      .run(JSON.stringify(squad_ids), id);
  }
  const updated = await db.prepare("SELECT * FROM tournaments WHERE id = ?").get(id);
  return NextResponse.json({ tournament: updated });
}
