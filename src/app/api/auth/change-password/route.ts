import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getSessionFromRequest, hashPassword, verifyPassword } from "@/lib/auth";

const changeSchema = z.object({
  currentPassword: z.string().min(4),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = changeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid input" },
      { status: 400 }
    );
  }

  const db = await getDb();
  const user = await db
    .prepare("SELECT id, password_hash FROM users WHERE id = ?")
    .get<{ id: string; password_hash: string }>(session.userId);

  if (!user || !verifyPassword(parsed.data.currentPassword, user.password_hash)) {
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
  }

  await db
    .prepare("UPDATE users SET password_hash = ? WHERE id = ?")
    .run(hashPassword(parsed.data.newPassword), user.id);

  return NextResponse.json({ ok: true });
}
