import { NextRequest, NextResponse } from "next/server";
import dns from "node:dns/promises";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";
import {
  hashPassword,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
} from "@/lib/auth";
import { validateStrictEmail } from "@/lib/emailValidation";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name is required (min 2 letters)").max(60),
  email: z.string().trim().max(100),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(60)
    .refine((val) => val.trim().length >= 6, "Password cannot be only spaces"),
  confirmPassword: z.string().optional(),
  club_code: z.enum(["KUFC"]).default("KUFC"),
});

async function verifyEmailDomainMx(domain: string): Promise<boolean> {
  try {
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
    ]);
    if (records === null) return true;
    return Array.isArray(records) && records.length > 0;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "ENOTFOUND" || code === "ENODATA" || code === "NXDOMAIN") {
      return false;
    }
    return true;
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const firstErr = parsed.error.issues[0]?.message || "Please check your details";
    return NextResponse.json({ error: firstErr }, { status: 400 });
  }

  const d = parsed.data;
  const emailCheck = validateStrictEmail(d.email);
  if (!emailCheck.ok) {
    return NextResponse.json({ error: emailCheck.error }, { status: 400 });
  }

  if (d.confirmPassword !== undefined && d.password !== d.confirmPassword) {
    return NextResponse.json(
      { error: "Passwords do not match. Please enter the same password." },
      { status: 400 }
    );
  }

  const email = emailCheck.email;
  const domain = email.split("@")[1] || "";
  const mxOk = await verifyEmailDomainMx(domain);
  if (!mxOk) {
    return NextResponse.json(
      { error: "Invalid email domain. Please enter a real working email (e.g. Gmail)." },
      { status: 400 }
    );
  }

  const db = await getDb();

  const exists = await db
    .prepare("SELECT id FROM users WHERE LOWER(identifier) = ?")
    .get(email);

  if (exists) {
    return NextResponse.json(
      { error: "This email is already registered. Please Sign In." },
      { status: 409 }
    );
  }

  const id = makeId("USR");
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO users (id, name, identifier, password_hash, role, player_id, club_code, created_at)
       VALUES (?, ?, ?, ?, 'PLAYER', NULL, ?, ?)`
    )
    .run(id, d.name, email, hashPassword(d.password), d.club_code, now);

  const token = signSessionToken({
    userId: id,
    name: d.name,
    role: "PLAYER",
    identifier: email,
  });

  const res = NextResponse.json(
    {
      user: {
        id,
        name: d.name,
        role: "PLAYER",
        identifier: email,
        club_code: d.club_code,
      },
    },
    { status: 201 }
  );

  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  return res;
}
