import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";

const createMsgSchema = z.object({
  club_status: z.enum(["OPEN", "CLOSED"]).default("OPEN"),
  headline: z.string().min(2),
  session_time: z.string().min(2),
  notes: z.array(z.string()).default([]),
  author: z.string().optional().default("Ubed Bhai (Head Coach)"),
  message_date: z.string().optional().default(new Date().toISOString().slice(0, 10)),
});

export async function GET() {
  const db = await getDb();
  const messages = await db
    .prepare("SELECT * FROM daily_messages ORDER BY created_at DESC LIMIT 20")
    .all();
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = createMsgSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid daily message" }, { status: 400 });
  }

  const d = parsed.data;
  const db = await getDb();
  const id = makeId("DMSG");
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO daily_messages (id, club_status, headline, session_time, notes_json, author, message_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      d.club_status,
      d.headline,
      d.session_time,
      JSON.stringify(d.notes.filter((n) => n.trim().length > 0)),
      d.author,
      d.message_date,
      now
    );

  const message = await db.prepare("SELECT * FROM daily_messages WHERE id = ?").get(id);
  return NextResponse.json({ message }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const { id, club_status, headline, session_time, notes } = body as {
    id?: string;
    club_status?: "OPEN" | "CLOSED";
    headline?: string;
    session_time?: string;
    notes?: string[];
  };

  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = await getDb();
  if (club_status) {
    await db.prepare("UPDATE daily_messages SET club_status = ? WHERE id = ?").run(club_status, id);
  }
  if (headline !== undefined) {
    await db.prepare("UPDATE daily_messages SET headline = ? WHERE id = ?").run(headline, id);
  }
  if (session_time !== undefined) {
    await db
      .prepare("UPDATE daily_messages SET session_time = ? WHERE id = ?")
      .run(session_time, id);
  }
  if (notes !== undefined) {
    await db
      .prepare("UPDATE daily_messages SET notes_json = ? WHERE id = ?")
      .run(JSON.stringify(notes.filter((n) => n.trim().length > 0)), id);
  }

  const updated = await db.prepare("SELECT * FROM daily_messages WHERE id = ?").get(id);
  return NextResponse.json({ message: updated });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = await getDb();
  await db.prepare("DELETE FROM daily_messages WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true });
}
