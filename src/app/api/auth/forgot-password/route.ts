import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";
import { hashPassword } from "@/lib/auth";

const requestSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

const resetSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  code: z.string().trim().min(6, "Enter the 6-digit verification code"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code.trim()).digest("hex");
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Valid email required" },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const db = await getDb();

  const user = await db
    .prepare("SELECT id, name FROM users WHERE LOWER(identifier) = ?")
    .get<{ id: string; name: string }>(email);

  if (user) {
    const code = String(crypto.randomInt(100000, 999999));
    const expiresAt = Date.now() + 1000 * 60 * 15;
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO password_resets (id, user_id, email, code_hash, expires_at, used, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`
      )
      .run(makeId("RST"), user.id, email, hashCode(code), expiresAt, now);
  }

  return NextResponse.json({
    ok: true,
    message:
      "If an account exists for this email, a password reset request has been logged. Connect SMTP or contact Club Admin to complete verification.",
  });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid reset fields" },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const db = await getDb();

  const record = await db
    .prepare(
      `SELECT * FROM password_resets
       WHERE LOWER(email) = ? AND used = 0
       ORDER BY created_at DESC LIMIT 1`
    )
    .get<{ id: string; user_id: string; code_hash: string; expires_at: number }>(email);

  if (!record || record.expires_at < Date.now() || record.code_hash !== hashCode(parsed.data.code)) {
    return NextResponse.json({ error: "Invalid or expired reset code" }, { status: 400 });
  }

  await db
    .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
    .run(hashPassword(parsed.data.newPassword), record.user_id);
  await db.prepare("UPDATE password_resets SET used = 1 WHERE id = ?").run(record.id);

  return NextResponse.json({ ok: true, message: "Password updated. You can sign in now." });
}
