import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import {
  ensurePushScheduler,
  getVapidKeys,
  sendPushToUser,
} from "@/lib/push";

const subscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(10),
    auth: z.string().min(6),
  }),
});

export async function GET(req: NextRequest) {
  ensurePushScheduler();
  const session = getSessionFromRequest(req);
  const { publicKey } = await getVapidKeys();

  let myDevices = 0;
  if (session) {
    const db = await getDb();
    const row = await db
      .prepare("SELECT COUNT(*) as c FROM push_subscriptions WHERE user_id = ?")
      .get<{ c: number }>(session.userId);
    myDevices = Number(row?.c ?? 0);
  }

  return NextResponse.json({ publicKey, myDevices });
}

export async function POST(req: NextRequest) {
  ensurePushScheduler();
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = subscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid push subscription" }, { status: 400 });
  }

  const db = await getDb();
  const now = new Date().toISOString();
  const ua = (req.headers.get("user-agent") || "").slice(0, 180);

  await db
    .prepare(
      `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, user_agent, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(endpoint) DO UPDATE SET
         user_id = excluded.user_id,
         p256dh = excluded.p256dh,
         auth = excluded.auth,
         user_agent = excluded.user_agent,
         updated_at = excluded.updated_at`
    )
    .run(
      makeId("PSH"),
      session.userId,
      parsed.data.endpoint,
      parsed.data.keys.p256dh,
      parsed.data.keys.auth,
      ua,
      now,
      now
    );

  return NextResponse.json({ ok: true });
}

export async function PUT(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const result = await sendPushToUser(session.userId, {
    title: "KUFC Alerts Active",
    body: `Hey ${session.name}, you'll receive instant training, match & club notices here!`,
    url: "/",
    tag: "kufc-test-alert",
  });

  if (result.sent === 0) {
    return NextResponse.json(
      { error: "No active phone subscription found. Tap Enable Phone Alerts first." },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, sent: result.sent });
}

export async function DELETE(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { endpoint?: string };
  const db = await getDb();
  if (body.endpoint) {
    await db
      .prepare("DELETE FROM push_subscriptions WHERE endpoint = ? AND user_id = ?")
      .run(body.endpoint, session.userId);
  } else {
    await db.prepare("DELETE FROM push_subscriptions WHERE user_id = ?").run(session.userId);
  }

  return NextResponse.json({ ok: true });
}
