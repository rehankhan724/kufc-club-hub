import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";

const createPromoSchema = z.object({
  player_id: z.string().min(1),
  from_group: z.enum(["B", "C"]),
  to_group: z.enum(["A", "B"]),
  status: z.enum(["WATCHLIST", "COMMITTEE_REVIEW", "APPROVED"]).default("COMMITTEE_REVIEW"),
  meeting_date: z.string().min(4),
  coach_remarks: z.string().min(3),
  approved_by: z.string().optional().default("Ubed R Khan & KUFC Committee"),
});

export async function GET() {
  const db = await getDb();
  const promotions = await db
    .prepare(
      `SELECT pr.*, p.name as player_name, p.photo_url as player_photo, p.position as player_position,
              p.jersey_number, p.group_tier as current_group
       FROM promotions pr
       JOIN players p ON pr.player_id = p.id
       ORDER BY
         CASE pr.status WHEN 'COMMITTEE_REVIEW' THEN 0 WHEN 'WATCHLIST' THEN 1 ELSE 2 END,
         pr.created_at DESC`
    )
    .all();

  return NextResponse.json({ promotions });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = createPromoSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid promotion input", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const db = await getDb();
  const player = await db
    .prepare("SELECT * FROM players WHERE id = ?")
    .get<{ id: string; name: string }>(d.player_id);

  if (!player) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }

  const id = makeId("PRM");
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO promotions (id, player_id, from_group, to_group, status, meeting_date, coach_remarks, approved_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      d.player_id,
      d.from_group,
      d.to_group,
      d.status,
      d.meeting_date,
      d.coach_remarks,
      d.approved_by,
      now
    );

  if (d.status === "APPROVED") {
    await db
      .prepare(
        `UPDATE players SET group_tier = ?, promotion_status = 'PROMOTED', promotion_target = NULL, promotion_note = ? WHERE id = ?`
      )
      .run(d.to_group, d.coach_remarks, d.player_id);

    await db
      .prepare(
        `INSERT INTO announcements (id, title, body, category, pinned, author, created_at)
         VALUES (?, ?, ?, 'PROMOTION', 1, ?, ?)`
      )
      .run(
        makeId("ANN"),
        `Official Promotion: ${player.name} → Group ${d.to_group}`,
        `After KUFC Committee review (${d.meeting_date}), ${player.name} has been promoted from Group ${d.from_group} to Group ${d.to_group}. Remarks: ${d.coach_remarks}`,
        d.approved_by,
        now
      );
  } else {
    await db
      .prepare(
        `UPDATE players SET promotion_status = ?, promotion_target = ?, promotion_note = ? WHERE id = ?`
      )
      .run(d.status, d.to_group, d.coach_remarks, d.player_id);
  }

  return NextResponse.json({ id, status: d.status }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, status, coach_remarks } = body as {
    id?: string;
    status?: "WATCHLIST" | "COMMITTEE_REVIEW" | "APPROVED";
    coach_remarks?: string;
  };

  if (!id || !status) {
    return NextResponse.json({ error: "Missing id or status" }, { status: 400 });
  }

  const db = await getDb();
  const promo = await db.prepare("SELECT * FROM promotions WHERE id = ?").get<{
    id: string;
    player_id: string;
    from_group: string;
    to_group: string;
    meeting_date: string;
    coach_remarks: string;
    approved_by: string;
  }>(id);

  if (!promo) {
    return NextResponse.json({ error: "Promotion record not found" }, { status: 404 });
  }

  const remarks = coach_remarks ?? promo.coach_remarks;
  await db
    .prepare("UPDATE promotions SET status = ?, coach_remarks = ? WHERE id = ?")
    .run(status, remarks, id);

  const player = await db
    .prepare("SELECT name FROM players WHERE id = ?")
    .get<{ name: string }>(promo.player_id);

  if (status === "APPROVED") {
    await db
      .prepare(
        `UPDATE players SET group_tier = ?, promotion_status = 'PROMOTED', promotion_target = NULL, promotion_note = ?, category = 'PRESENT' WHERE id = ?`
      )
      .run(promo.to_group, remarks, promo.player_id);

    const now = new Date().toISOString();
    await db
      .prepare(
        `INSERT INTO announcements (id, title, body, category, pinned, author, created_at)
         VALUES (?, ?, ?, 'PROMOTION', 1, ?, ?)`
      )
      .run(
        makeId("ANN"),
        `Committee Promotion: ${player?.name ?? "Player"} → Group ${promo.to_group}`,
        `Congratulations! Following Committee review, ${player?.name ?? "Player"} has officially stepped up from Group ${promo.from_group} to Group ${promo.to_group}. ${remarks}`,
        promo.approved_by,
        now
      );
  } else {
    await db
      .prepare(
        `UPDATE players SET promotion_status = ?, promotion_target = ?, promotion_note = ? WHERE id = ?`
      )
      .run(status, promo.to_group, remarks, promo.player_id);
  }

  return NextResponse.json({ updated: true, status });
}
