import { NextRequest, NextResponse } from "next/server";
import { getDb, makeId } from "@/lib/db";

export async function GET() {
  const db = await getDb();
  const locations = await db.prepare("SELECT * FROM locations ORDER BY kind ASC, name ASC").all();
  return NextResponse.json({ locations });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = await getDb();
  const id = makeId("LOC");

  await db
    .prepare(
      `INSERT INTO locations (id, name, city, kind, address, surface, timings_note, maps_url, landmark, distance_from_indore)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      body.name,
      body.city ?? "Indore",
      body.kind ?? "AWAY_CITY",
      body.address ?? "",
      body.surface ?? "Turf / Ground",
      body.timings_note ?? "",
      body.maps_url ?? `https://maps.google.com/?q=${encodeURIComponent(body.city || body.name)}`,
      body.landmark ?? "",
      body.distance_from_indore ?? ""
    );

  const created = await db.prepare("SELECT * FROM locations WHERE id = ?").get(id);
  return NextResponse.json({ location: created }, { status: 201 });
}
