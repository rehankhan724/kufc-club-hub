import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, makeId } from "@/lib/db";
import { getSessionFromRequest } from "@/lib/auth";
import {
  dispatchDueScheduledPushes,
  ensurePushScheduler,
  sendPushToRole,
} from "@/lib/push";

async function resolvePlayerGrade(userId: string, userName: string): Promise<string> {
  const db = await getDb();
  const userRow = await db
    .prepare("SELECT player_id FROM users WHERE id = ?")
    .get<{ player_id?: string | null }>(userId);

  if (userRow?.player_id) {
    const byId = await db
      .prepare("SELECT group_tier FROM players WHERE id = ?")
      .get<{ group_tier?: string }>(userRow.player_id);
    if (byId?.group_tier) return byId.group_tier;
  }

  const trimmed = userName.trim();
  if (!trimmed) return "";

  const exact = await db
    .prepare("SELECT group_tier FROM players WHERE LOWER(TRIM(name)) = LOWER(?) LIMIT 1")
    .get<{ group_tier?: string }>(trimmed);
  if (exact?.group_tier) return exact.group_tier;

  const firstWord = trimmed.split(/\s+/)[0];
  if (firstWord && firstWord.length >= 2) {
    const byFirst = await db
      .prepare("SELECT group_tier FROM players WHERE LOWER(TRIM(name)) = LOWER(?) LIMIT 1")
      .get<{ group_tier?: string }>(firstWord);
    if (byFirst?.group_tier) return byFirst.group_tier;
  }

  return "";
}

const createNotifSchema = z.object({
  club_status: z.enum(["OPEN", "CLOSED", "INFO"]).default("OPEN"),
  title: z.string().min(2),
  message: z.string().optional().default(""),
  session_time: z.string().optional().default(""),
  notes: z.array(z.string()).optional().default([]),
  requires_reply: z.boolean().optional().default(true),
  scheduled_at: z.string().optional().default(""),
});

export async function GET(req: NextRequest) {
  ensurePushScheduler();
  await dispatchDueScheduledPushes().catch(() => {});

  const session = getSessionFromRequest(req);
  const includeScheduled =
    req.nextUrl.searchParams.get("includeScheduled") === "true" &&
    session?.role === "COACH";

  const db = await getDb();
  const nowIso = new Date().toISOString();

  type NotifRow = {
    id: string;
    club_status: "OPEN" | "CLOSED" | "INFO";
    title: string;
    message: string;
    session_time: string;
    notes_json: string;
    requires_reply: number;
    scheduled_at: string;
    sender: string;
    created_at: string;
  };

  type ReplyRow = {
    id: string;
    notification_id: string;
    user_id: string;
    user_name: string;
    player_grade?: string;
    reply: "COMING" | "CANT_JOIN" | "NOT_CONFIRM";
    coach_seen?: number;
    updated_at: string;
  };

  const [allNotifs, allReplies] = await Promise.all([
    db
      .prepare(
        `SELECT * FROM notifications
         ORDER BY COALESCE(NULLIF(scheduled_at, ''), created_at) DESC
         LIMIT 30`
      )
      .all<NotifRow>(),
    db.prepare("SELECT * FROM notification_replies ORDER BY updated_at DESC").all<ReplyRow>(),
  ]);

  const normalizedReplies = await Promise.all(
    allReplies.map(async (r) => ({
      ...r,
      player_grade: r.player_grade || (await resolvePlayerGrade(r.user_id, r.user_name)),
      coach_seen: r.coach_seen ?? 0,
    }))
  );

  const enrich = (n: NotifRow) => {
    const repliesForN = normalizedReplies.filter((r) => r.notification_id === n.id);
    const myReply = session
      ? repliesForN.find((r) => r.user_id === session.userId)?.reply || null
      : null;
    const effectiveTime = n.scheduled_at || n.created_at;
    const isScheduledFuture = Boolean(n.scheduled_at && n.scheduled_at > nowIso);

    return {
      ...n,
      effectiveTime,
      isScheduledFuture,
      myReply,
      comingCount: repliesForN.filter((r) => r.reply === "COMING").length,
      cantJoinCount: repliesForN.filter((r) => r.reply === "CANT_JOIN").length,
      notConfirmCount: repliesForN.filter((r) => r.reply === "NOT_CONFIRM").length,
      replies: repliesForN,
    };
  };

  const enrichedAll = allNotifs.map(enrich);
  const published = enrichedAll.filter((n) => !n.isScheduledFuture);
  const scheduled = includeScheduled
    ? enrichedAll.filter((n) => n.isScheduledFuture)
    : [];

  const notifTitleMap = new Map(allNotifs.map((n) => [n.id, n.title]));
  const coachAlerts =
    session?.role === "COACH"
      ? normalizedReplies.slice(0, 25).map((r) => ({
          id: r.id,
          notification_id: r.notification_id,
          notification_title: notifTitleMap.get(r.notification_id) || "Club Notice",
          user_id: r.user_id,
          user_name: r.user_name,
          player_grade: r.player_grade,
          reply: r.reply,
          coach_seen: r.coach_seen,
          updated_at: r.updated_at,
        }))
      : [];

  const pendingCount = session
    ? session.role === "COACH"
      ? coachAlerts.filter((a) => a.coach_seen === 0).length
      : published.filter((n) => n.requires_reply === 1 && !n.myReply).length
    : 0;

  return NextResponse.json({
    notifications: published,
    scheduled,
    coachAlerts,
    pendingCount,
  });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "COACH") {
    return NextResponse.json({ error: "Coach access required" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createNotifSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid broadcast data" }, { status: 400 });
  }

  const d = parsed.data;
  const db = await getDb();
  const id = makeId("NTF");
  const now = new Date().toISOString();
  const scheduledAt = d.scheduled_at?.trim() ? d.scheduled_at.trim() : now;

  await db
    .prepare(
      `INSERT INTO notifications (
        id, club_status, title, message, session_time, notes_json, requires_reply, scheduled_at, sender, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      d.club_status,
      d.title,
      d.message,
      d.session_time,
      JSON.stringify(d.notes.filter((x) => x.trim().length > 0)),
      d.requires_reply ? 1 : 0,
      scheduledAt,
      session.name,
      now
    );

  const created = await db.prepare("SELECT * FROM notifications WHERE id = ?").get(id);
  if (scheduledAt <= now) {
    await dispatchDueScheduledPushes();
  }
  return NextResponse.json({ notification: created }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "COACH") {
    return NextResponse.json({ error: "Coach access required" }, { status: 403 });
  }

  const body = await req.json();
  const { id, club_status, title, message, session_time, notes, requires_reply, scheduled_at } =
    body as {
      id?: string;
      club_status?: "OPEN" | "CLOSED" | "INFO";
      title?: string;
      message?: string;
      session_time?: string;
      notes?: string[];
      requires_reply?: boolean;
      scheduled_at?: string;
    };

  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = await getDb();
  if (club_status) {
    await db.prepare("UPDATE notifications SET club_status = ? WHERE id = ?").run(club_status, id);
  }
  if (title !== undefined) {
    await db.prepare("UPDATE notifications SET title = ? WHERE id = ?").run(title, id);
  }
  if (message !== undefined) {
    await db.prepare("UPDATE notifications SET message = ? WHERE id = ?").run(message, id);
  }
  if (session_time !== undefined) {
    await db
      .prepare("UPDATE notifications SET session_time = ? WHERE id = ?")
      .run(session_time, id);
  }
  if (notes !== undefined) {
    await db
      .prepare("UPDATE notifications SET notes_json = ? WHERE id = ?")
      .run(JSON.stringify(notes.filter((x) => x.trim().length > 0)), id);
  }
  if (requires_reply !== undefined) {
    await db
      .prepare("UPDATE notifications SET requires_reply = ? WHERE id = ?")
      .run(requires_reply ? 1 : 0, id);
  }
  if (scheduled_at !== undefined) {
    const nextSched = scheduled_at || new Date().toISOString();
    await db
      .prepare("UPDATE notifications SET scheduled_at = ?, push_sent = 0 WHERE id = ?")
      .run(nextSched, id);
    await dispatchDueScheduledPushes();
  }

  const updated = await db.prepare("SELECT * FROM notifications WHERE id = ?").get(id);
  return NextResponse.json({ notification: updated });
}

export async function PATCH(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = (await req.json()) as {
    action?: "MARK_COACH_SEEN";
    notification_id?: string;
    reply?: "COMING" | "CANT_JOIN" | "NOT_CONFIRM";
  };

  const db = await getDb();

  if (body.action === "MARK_COACH_SEEN" && session.role === "COACH") {
    await db.prepare("UPDATE notification_replies SET coach_seen = 1 WHERE coach_seen = 0").run();
    return NextResponse.json({ ok: true });
  }

  const { notification_id, reply } = body;

  if (
    !notification_id ||
    !reply ||
    !["COMING", "CANT_JOIN", "NOT_CONFIRM"].includes(reply)
  ) {
    return NextResponse.json({ error: "Invalid reply" }, { status: 400 });
  }

  const playerGrade = await resolvePlayerGrade(session.userId, session.name);
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO notification_replies (id, notification_id, user_id, user_name, player_grade, reply, coach_seen, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)
       ON CONFLICT(notification_id, user_id) DO UPDATE SET
         user_name = excluded.user_name,
         player_grade = excluded.player_grade,
         reply = excluded.reply,
         coach_seen = 0,
         updated_at = excluded.updated_at`
    )
    .run(
      makeId("RPL"),
      notification_id,
      session.userId,
      session.name,
      playerGrade,
      reply,
      now
    );

  const notifRow = await db
    .prepare("SELECT title, session_time FROM notifications WHERE id = ?")
    .get<{ title?: string; session_time?: string }>(notification_id);

  const replyLabel =
    reply === "COMING"
      ? "I'm Coming"
      : reply === "CANT_JOIN"
      ? "Can't Join"
      : "Not Confirm";
  const gradeLabel = playerGrade ? `Grade ${playerGrade}` : "Player";
  const timeSuffix = notifRow?.session_time ? ` (${notifRow.session_time})` : "";

  await sendPushToRole("COACH", {
    title: `${session.name} (${gradeLabel}) · ${replyLabel}`,
    body: `${session.name} (${gradeLabel}) submitted "${replyLabel}" for "${
      notifRow?.title || "Club Notice"
    }"${timeSuffix}.`,
    url: "/coach",
    tag: `kufc-reply-${notification_id}-${session.userId}`,
  });

  return NextResponse.json({ ok: true, reply, player_grade: playerGrade });
}

export async function DELETE(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== "COACH") {
    return NextResponse.json({ error: "Coach access required" }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = await getDb();
  await db.prepare("DELETE FROM notifications WHERE id = ?").run(id);
  return NextResponse.json({ deleted: true });
}
