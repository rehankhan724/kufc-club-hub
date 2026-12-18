import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ user: null });
  }

  const db = await getDb();
  const dbUser = await db
    .prepare("SELECT id, name, role, identifier FROM users WHERE id = ?")
    .get<{ id: string; name: string; role: "COACH" | "PLAYER"; identifier: string }>(
      session.userId
    );

  if (!dbUser) {
    return NextResponse.json({ user: null });
  }

  return NextResponse.json({
    user: {
      id: dbUser.id,
      name: dbUser.name,
      role: dbUser.role,
      identifier: dbUser.identifier,
    },
  });
}
