import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";

const createSurpriseSchema = z.object({
  title: z.string().min(3),
  teaser: z.string().min(3),
  reveal_details: z.string().min(3),
  reward_badge: z.string().optional().default("CLUB SURPRISE"),
  drop_date: z.string().optional().default(new Date().toISOString().slice(0, 10)),
  is_revealed: z.boolean().optional().default(false),
});

export async function GET() {
  const db = await getDb();
  const surprises = await db.prepare("SELECT * FROM surprises ORDER BY created_at DESC").all();
  return NextResponse.json({ surprises });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = createSurpriseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid surprise payload" }, { status: 400 });
  }
  const d = parsed.data;
  const db = await getDb();
  const id = makeId("SRP");
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO surprises (id, title, teaser, reveal_details, reward_badge, drop_date, is_revealed, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(id, d.title, d.teaser, d.reveal_details, d.reward_badge, d.drop_date, d.is_revealed ? 1 : 0, now);

  const created = await db.prepare("SELECT * FROM surprises WHERE id = ?").get(id);
  return NextResponse.json({ surprise: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, is_revealed } = body as { id?: string; is_revealed?: boolean };
  if (!id) return NextResponse.json({ error: "Missing surprise id" }, { status: 400 });

  const db = await getDb();
  await db.prepare("UPDATE surprises SET is_revealed = ? WHERE id = ?").run(is_revealed ? 1 : 0, id);
  const updated = await db.prepare("SELECT * FROM surprises WHERE id = ?").get(id);
  return NextResponse.json({ surprise: updated });
}
