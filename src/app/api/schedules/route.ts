import { NextRequest, NextResponse } from "next/server";
import { getDb, makeId, type SqlArg } from "@/lib/db";

export async function GET() {
  const db = await getDb();
  const schedules = await db
    .prepare(
      `SELECT s.*, l.name as location_name, l.maps_url as location_maps
       FROM schedules s
       LEFT JOIN locations l ON s.location_id = l.id
       ORDER BY s.is_next_featured DESC, s.id ASC`
    )
    .all();

  return NextResponse.json({ schedules });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await getDb();
  const id = makeId("SCH");

  await db
    .prepare(
      `INSERT INTO schedules (
        id, title, session_type, group_tier, day_of_week, start_time, end_time,
        reporting_time, kit_color, location_id, coach_focus, is_next_featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      body.title ?? "Practice Session",
      body.session_type ?? "PRACTICE",
      body.group_tier ?? "ALL",
      body.day_of_week ?? "Daily",
      body.start_time ?? "04:00 PM",
      body.end_time ?? "06:00 PM",
      body.reporting_time ?? "03:45 PM",
      body.kit_color ?? "Proper Players Jersey",
      body.location_id ?? "LOC-KHAJRANA",
      body.coach_focus ?? "",
      body.is_next_featured ? 1 : 0
    );

  const created = await db.prepare("SELECT * FROM schedules WHERE id = ?").get(id);
  return NextResponse.json({ schedule: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id } = body as { id?: string };
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = await getDb();
  const allowed = [
    "title",
    "session_type",
    "group_tier",
    "day_of_week",
    "start_time",
    "end_time",
    "reporting_time",
    "kit_color",
    "coach_focus",
    "is_next_featured",
  ];

  const updates: string[] = [];
  const vals: SqlArg[] = [];
  for (const key of allowed) {
    if (key in body) {
      updates.push(`${key} = ?`);
      vals.push(key === "is_next_featured" ? (body[key] ? 1 : 0) : body[key]);
    }
  }
  if (updates.length > 0) {
    vals.push(id);
    await db.prepare(`UPDATE schedules SET ${updates.join(", ")} WHERE id = ?`).run(...vals);
  }

  const updated = await db.prepare("SELECT * FROM schedules WHERE id = ?").get(id);
  return NextResponse.json({ schedule: updated });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = await getDb();
  await db.prepare("DELETE FROM schedules WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true });
}
