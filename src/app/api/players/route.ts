import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";

const createPlayerSchema = z.object({
  club_code: z.enum(["KUFC"]).default("KUFC"),
  name: z.string().min(2).max(80),
  age: z.coerce.number().int().min(5).max(55).optional().default(16),
  jersey_number: z.coerce.number().int().min(0).max(999).optional().default(0),
  position: z.string().max(30).optional().default(""),
  group_tier: z.enum(["A", "B", "C"]),
  category: z.enum(["PRESENT", "OLD", "GROWING"]).default("PRESENT"),
  is_best_player: z.boolean().optional().default(false),
  award_title: z.string().optional().default(""),
  photo_url: z.string().optional().default(""),
  matches_played: z.coerce.number().int().min(0).optional().default(0),
  goals: z.coerce.number().int().min(0).optional().default(0),
  assists: z.coerce.number().int().min(0).optional().default(0),
  joined_year: z.coerce.number().int().min(2013).max(2030).optional().default(2026),
  phone: z.string().optional().default(""),
  guardian_phone: z.string().optional().default(""),
  blood_group: z.string().optional().default(""),
  jersey_size: z.string().optional().default("M"),
  promotion_note: z.string().optional().default(""),
});

export async function GET() {
  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT p.*,
        COALESCE(
          ROUND(
            100.0 * SUM(CASE WHEN a.status IN ('PRESENT', 'LATE') THEN 1 ELSE 0 END)
            / NULLIF(COUNT(a.id), 0)
          ), 100
        ) as attendance_rate
       FROM players p
       LEFT JOIN attendance a ON a.player_id = p.id
       GROUP BY p.id
       ORDER BY
         CASE p.category WHEN 'PRESENT' THEN 0 WHEN 'GROWING' THEN 1 ELSE 2 END,
         CASE p.group_tier WHEN 'A' THEN 0 WHEN 'B' THEN 1 ELSE 2 END,
         p.name ASC`
    )
    .all();

  return NextResponse.json({ players: rows });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createPlayerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid player details", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const db = await getDb();
    const id = makeId("PLR");
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO players (
          id, club_code, name, age, jersey_number, position, group_tier, category,
          promotion_status, promotion_target, promotion_note, is_best_player, award_title,
          photo_url, matches_played, goals, assists, joined_year, phone, guardian_phone,
          blood_group, jersey_size, is_starter_placeholder, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'NONE', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
      )
      .run(
        id,
        d.club_code,
        d.name,
        d.age,
        d.jersey_number,
        d.position.toUpperCase(),
        d.group_tier,
        d.category,
        d.promotion_note,
        d.is_best_player ? 1 : 0,
        d.award_title,
        d.photo_url,
        d.matches_played,
        d.goals,
        d.assists,
        d.joined_year,
        d.phone,
        d.guardian_phone,
        d.blood_group,
        d.jersey_size,
        now
      );

    const player = await db.prepare("SELECT * FROM players WHERE id = ?").get(id);
    return NextResponse.json({ player }, { status: 201 });
  } catch (err) {
    console.error("POST /api/players error:", err);
    return NextResponse.json({ error: "Failed to add player" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const clearStarters = req.nextUrl.searchParams.get("clearStarters");
  if (clearStarters === "true") {
    const db = await getDb();
    await db.prepare("DELETE FROM players WHERE is_starter_placeholder = 1").run();
    return NextResponse.json({ cleared: true });
  }
  return NextResponse.json({ error: "Specify player id or clearStarters=true" }, { status: 400 });
}
