import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";

const createMatchSchema = z.object({
  tournament_id: z.string().min(1),
  stage: z.string().min(1),
  home_team: z.string().min(1),
  away_team: z.string().min(1),
  match_date: z.string().min(4),
  match_time: z.string().min(2),
  venue: z.string().min(2),
  status: z.enum(["UPCOMING", "LIVE", "FT"]).default("UPCOMING"),
  home_score: z.number().int().nullable().optional().default(null),
  away_score: z.number().int().nullable().optional().default(null),
  scorers_note: z.string().optional().default(""),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = createMatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid match input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const db = await getDb();
  const id = makeId("MCH");

  await db
    .prepare(
      `INSERT INTO tournament_matches (
        id, tournament_id, stage, home_team, away_team, home_score, away_score,
        match_date, match_time, venue, status, scorers_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      d.tournament_id,
      d.stage,
      d.home_team,
      d.away_team,
      d.home_score,
      d.away_score,
      d.match_date,
      d.match_time,
      d.venue,
      d.status,
      d.scorers_note
    );

  const match = await db.prepare("SELECT * FROM tournament_matches WHERE id = ?").get(id);
  return NextResponse.json({ match }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, home_score, away_score, status, scorers_note } = body as {
    id?: string;
    home_score?: number | null;
    away_score?: number | null;
    status?: "UPCOMING" | "LIVE" | "FT";
    scorers_note?: string;
  };
  if (!id) return NextResponse.json({ error: "Missing match id" }, { status: 400 });

  const db = await getDb();
  await db
    .prepare(
      `UPDATE tournament_matches
       SET home_score = COALESCE(?, home_score),
           away_score = COALESCE(?, away_score),
           status = COALESCE(?, status),
           scorers_note = COALESCE(?, scorers_note)
       WHERE id = ?`
    )
    .run(
      home_score ?? null,
      away_score ?? null,
      status ?? null,
      scorers_note ?? null,
      id
    );

  const match = await db.prepare("SELECT * FROM tournament_matches WHERE id = ?").get(id);
  return NextResponse.json({ match });
}
