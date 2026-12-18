import { NextRequest, NextResponse } from "next/server";
import { getDb, type SqlArg } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const body = await req.json();
  const db = await getDb();

  const existing = await db.prepare("SELECT * FROM players WHERE id = ?").get(id);
  if (!existing) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }

  const allowedFields = [
    "name",
    "age",
    "jersey_number",
    "position",
    "group_tier",
    "category",
    "club_code",
    "is_best_player",
    "award_title",
    "photo_url",
    "matches_played",
    "goals",
    "assists",
    "phone",
    "guardian_phone",
    "blood_group",
    "jersey_size",
    "promotion_note",
    "is_starter_placeholder",
  ];

  const updates: string[] = [];
  const values: SqlArg[] = [];

  for (const field of allowedFields) {
    if (field in body) {
      updates.push(`${field} = ?`);
      if (field === "is_best_player" || field === "is_starter_placeholder") {
        values.push(body[field] ? 1 : 0);
      } else {
        values.push(body[field]);
      }
    }
  }

  if (updates.length === 0) {
    return NextResponse.json({ player: existing });
  }

  values.push(id);
  await db.prepare(`UPDATE players SET ${updates.join(", ")} WHERE id = ?`).run(...values);
  const updated = await db.prepare("SELECT * FROM players WHERE id = ?").get(id);
  return NextResponse.json({ player: updated });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = await getDb();
  await db.prepare("DELETE FROM players WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true, id });
}
