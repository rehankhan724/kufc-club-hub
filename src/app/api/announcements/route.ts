import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";

const createAnnSchema = z.object({
  title: z.string().min(3),
  body: z.string().min(3),
  category: z.enum(["CLUB", "TOURNAMENT", "PROMOTION", "EVENT", "URGENT"]).default("CLUB"),
  pinned: z.boolean().optional().default(false),
  author: z.string().optional().default("Coach Ubed R Khan"),
});

export async function GET() {
  const db = await getDb();
  const announcements = await db
    .prepare("SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC")
    .all();
  return NextResponse.json({ announcements });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = createAnnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid announcement" }, { status: 400 });
  }
  const d = parsed.data;
  const db = await getDb();
  const id = makeId("ANN");
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO announcements (id, title, body, category, pinned, author, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, d.title, d.body, d.category, d.pinned ? 1 : 0, d.author, now);

  const created = await db.prepare("SELECT * FROM announcements WHERE id = ?").get(id);
  return NextResponse.json({ announcement: created }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const db = await getDb();
  await db.prepare("DELETE FROM announcements WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true });
}
