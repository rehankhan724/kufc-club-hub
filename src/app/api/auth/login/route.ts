import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { validateStrictEmail } from "@/lib/emailValidation";

const loginSchema = z.object({
  email: z.string().trim(),
  password: z.string().min(1, "Please enter your password"),
});

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    const firstErr = parsed.error.issues[0]?.message || "Invalid email or password";
    return NextResponse.json({ error: firstErr }, { status: 400 });
  }

  const emailCheck = validateStrictEmail(parsed.data.email);
  if (!emailCheck.ok) {
    return NextResponse.json({ error: emailCheck.error }, { status: 400 });
  }

  const email = emailCheck.email;
  const db = await getDb();

  const user = await db
    .prepare("SELECT * FROM users WHERE LOWER(identifier) = ?")
    .get<{
      id: string;
      name: string;
      identifier: string;
      password_hash: string;
      role: "COACH" | "PLAYER";
      club_code: string;
    }>(email);

  if (!user) {
    return NextResponse.json(
      { error: "No account found with this email. Please Sign Up first." },
      { status: 401 }
    );
  }

  if (!verifyPassword(parsed.data.password, user.password_hash)) {
    return NextResponse.json(
      {
        error:
          "Wrong password. Enter the exact password you set on Sign Up (or tap Forgot password?).",
      },
      { status: 401 }
    );
  }

  const token = signSessionToken({
    userId: user.id,
    name: user.name,
    role: user.role,
    identifier: user.identifier,
  });

  const res = NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      role: user.role,
      identifier: user.identifier,
      club_code: user.club_code,
    },
  });

  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return res;
}
