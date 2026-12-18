import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";

const registrationSchema = z.object({
  applicant_name: z.string().min(1),
  age: z.coerce.number().int().min(5).max(60).optional().default(16),
  phone: z.string().optional().default(""),
  guardian_phone: z.string().optional().default(""),
  preferred_group: z.enum(["A", "B", "C"]).default("B"),
  preferred_position: z.string().default("MID"),
  jersey_size: z.string().default("M"),
  blood_group: z.string().optional().default(""),
  fee_month: z.string().optional().default(new Date().toISOString().slice(0, 7)),
  fee_date: z.string().optional().default(new Date().toISOString().slice(0, 10)),
  amount: z.coerce.number().int().min(0).optional(),
  payment_method: z.enum(["CASH", "ONLINE"]).optional().default("CASH"),
  payment_status: z.enum(["PAID", "UNPAID", "DUE", "OVERDUE"]).optional().default("UNPAID"),
  registration_status: z.enum(["APPROVED", "PENDING"]).optional().default("APPROVED"),
  club_code: z.enum(["KUFC"]).optional().default("KUFC"),
});

export async function GET() {
  const db = await getDb();
  const records = await db
    .prepare("SELECT * FROM fees_and_registrations ORDER BY created_at DESC")
    .all();

  return NextResponse.json({ records });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid registration form", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const db = await getDb();
  const id = makeId("FEE");
  const now = new Date().toISOString();
  const defaultFee = d.preferred_group === "A" ? 800 : d.preferred_group === "B" ? 700 : 600;
  const receiptNo =
    d.payment_status === "PAID"
      ? `KUFC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`
      : "";
  const feeDate = d.fee_date || now.slice(0, 10);
  const paidAt = d.payment_status === "PAID" ? feeDate : null;

  await db
    .prepare(
      `INSERT INTO fees_and_registrations (
        id, player_id, applicant_name, age, phone, guardian_phone, preferred_group,
        preferred_position, jersey_size, blood_group, fee_month, fee_date, amount,
        payment_method, payment_status, registration_status, receipt_no, paid_at, created_at
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      d.applicant_name.trim(),
      d.age,
      d.phone.trim(),
      d.guardian_phone,
      d.preferred_group,
      d.preferred_position,
      d.jersey_size,
      d.blood_group,
      d.fee_month,
      feeDate,
      d.amount ?? defaultFee,
      d.payment_method,
      d.payment_status,
      d.registration_status,
      receiptNo,
      paidAt,
      now
    );

  const created = await db.prepare("SELECT * FROM fees_and_registrations WHERE id = ?").get(id);
  return NextResponse.json({ record: created }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const {
    id,
    applicant_name,
    phone,
    payment_method,
    payment_status,
    registration_status,
    fee_date,
  } = body as {
    id?: string;
    applicant_name?: string;
    phone?: string;
    payment_method?: "CASH" | "ONLINE";
    payment_status?: "PAID" | "UNPAID" | "DUE" | "OVERDUE";
    registration_status?: "APPROVED" | "PENDING";
    fee_date?: string;
  };

  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = await getDb();
  const existing = await db.prepare("SELECT * FROM fees_and_registrations WHERE id = ?").get<{
    id: string;
    player_id: string | null;
    applicant_name: string;
    age: number;
    phone: string;
    guardian_phone: string;
    preferred_group: "A" | "B" | "C";
    preferred_position: string;
    jersey_size: string;
    blood_group: string;
    receipt_no: string;
    fee_date: string;
  }>(id);

  if (!existing) return NextResponse.json({ error: "Record not found" }, { status: 404 });

  const now = new Date().toISOString();

  if (applicant_name !== undefined && applicant_name.trim()) {
    await db
      .prepare("UPDATE fees_and_registrations SET applicant_name = ? WHERE id = ?")
      .run(applicant_name.trim(), id);
  }
  if (phone !== undefined) {
    await db
      .prepare("UPDATE fees_and_registrations SET phone = ? WHERE id = ?")
      .run(phone.trim(), id);
  }
  if (payment_method === "CASH" || payment_method === "ONLINE") {
    await db
      .prepare("UPDATE fees_and_registrations SET payment_method = ? WHERE id = ?")
      .run(payment_method, id);
  }
  if (fee_date !== undefined) {
    await db
      .prepare("UPDATE fees_and_registrations SET fee_date = ? WHERE id = ?")
      .run(fee_date, id);
  }

  if (payment_status) {
    const receiptNo =
      payment_status === "PAID"
        ? existing.receipt_no ||
          `KUFC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`
        : "";
    const paidAt =
      payment_status === "PAID" ? fee_date || existing.fee_date || now.slice(0, 10) : null;

    await db
      .prepare(
        "UPDATE fees_and_registrations SET payment_status = ?, receipt_no = ?, paid_at = ? WHERE id = ?"
      )
      .run(payment_status, receiptNo, paidAt, id);
  }

  if (registration_status) {
    await db
      .prepare("UPDATE fees_and_registrations SET registration_status = ? WHERE id = ?")
      .run(registration_status, id);

    if (registration_status === "APPROVED" && !existing.player_id) {
      const playerId = makeId("PLR");
      const maxJersey = await db
        .prepare("SELECT COALESCE(MAX(jersey_number), 30) as m FROM players")
        .get<{ m: number }>();
      const nextJersey = (Number(maxJersey?.m ?? 30) % 98) + 1;

      await db
        .prepare(
          `INSERT INTO players (
            id, club_code, name, age, jersey_number, position, group_tier, category,
            promotion_status, promotion_target, promotion_note, is_best_player, award_title,
            photo_url, matches_played, goals, assists, joined_year, phone, guardian_phone,
            blood_group, jersey_size, is_starter_placeholder, created_at
          ) VALUES (?, 'KUFC', ?, ?, ?, ?, ?, 'PRESENT', 'NONE', NULL, 'Registered via Club Ops', 0, '', '', 0, 0, 0, ?, ?, ?, ?, ?, 0, ?)`
        )
        .run(
          playerId,
          existing.applicant_name,
          existing.age,
          nextJersey,
          existing.preferred_position,
          existing.preferred_group,
          new Date().getFullYear(),
          existing.phone,
          existing.guardian_phone,
          existing.blood_group,
          existing.jersey_size,
          now
        );

      await db
        .prepare("UPDATE fees_and_registrations SET player_id = ? WHERE id = ?")
        .run(playerId, id);
    }
  }

  if (body.amount !== undefined) {
    await db
      .prepare("UPDATE fees_and_registrations SET amount = ? WHERE id = ?")
      .run(Number(body.amount), id);
  }
  if (body.fee_month !== undefined) {
    await db
      .prepare("UPDATE fees_and_registrations SET fee_month = ? WHERE id = ?")
      .run(body.fee_month, id);
  }
  if (body.preferred_group !== undefined) {
    await db
      .prepare("UPDATE fees_and_registrations SET preferred_group = ? WHERE id = ?")
      .run(body.preferred_group, id);
  }

  const updated = await db.prepare("SELECT * FROM fees_and_registrations WHERE id = ?").get(id);
  return NextResponse.json({ record: updated });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const db = await getDb();
  await db.prepare("DELETE FROM fees_and_registrations WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true });
}
