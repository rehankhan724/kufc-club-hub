import { generateVAPIDKeys, sendNotification, setVapidDetails } from "web-push";
import { getDb } from "./db";

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

interface PushSubRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

declare global {
  var __kufcPushTimer: ReturnType<typeof setInterval> | undefined;
  var __kufcDispatchLock: boolean | undefined;
}

export async function getVapidKeys(): Promise<VapidKeys> {
  const db = await getDb();
  const row = await db
    .prepare("SELECT value FROM app_settings WHERE key = 'vapid_keys'")
    .get<{ value?: string }>();

  if (row?.value) {
    try {
      const parsed = JSON.parse(row.value) as Partial<VapidKeys>;
      if (parsed.publicKey && parsed.privateKey) {
        return { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
      }
    } catch {
      // regenerate cleanly below
    }
  }

  const keys = generateVAPIDKeys();
  await db
    .prepare(
      `INSERT INTO app_settings (key, value) VALUES ('vapid_keys', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    )
    .run(JSON.stringify(keys));
  return keys;
}

async function configureWebPush(): Promise<VapidKeys> {
  const keys = await getVapidKeys();
  setVapidDetails("mailto:coach@kufc.club", keys.publicKey, keys.privateKey);
  return keys;
}

export async function sendPushToSubscriptions(
  subs: PushSubRow[],
  payload: PushPayload
): Promise<{ sent: number; removed: number }> {
  if (subs.length === 0) return { sent: 0, removed: 0 };
  await configureWebPush();

  const db = await getDb();
  const bodyStr = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || "/",
    tag: payload.tag || "kufc-notice",
  });

  let sent = 0;
  let removed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          bodyStr,
          { TTL: 86400 }
        );
        sent += 1;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await db.prepare("DELETE FROM push_subscriptions WHERE id = ?").run(sub.id);
          removed += 1;
        }
      }
    })
  );

  return { sent, removed };
}

export async function sendPushToAll(payload: PushPayload) {
  const db = await getDb();
  const subs = await db
    .prepare("SELECT id, endpoint, p256dh, auth FROM push_subscriptions")
    .all<PushSubRow>();
  return sendPushToSubscriptions(subs, payload);
}

export async function sendPushToUser(userId: string, payload: PushPayload) {
  const db = await getDb();
  const subs = await db
    .prepare("SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?")
    .all<PushSubRow>(userId);
  return sendPushToSubscriptions(subs, payload);
}

export async function sendPushToRole(
  targetRole: "COACH" | "PLAYER",
  payload: PushPayload
) {
  const db = await getDb();
  const subs = await db
    .prepare(
      `SELECT ps.id, ps.endpoint, ps.p256dh, ps.auth
       FROM push_subscriptions ps
       JOIN users u ON u.id = ps.user_id
       WHERE u.role = ?`
    )
    .all<PushSubRow>(targetRole);
  return sendPushToSubscriptions(subs, payload);
}

/**
 * Checks database for any notifications whose scheduled time has arrived and not yet pushed,
 * marks them pushed, and dispatches Web Push alerts to all subscribed phones.
 */
export async function dispatchDueScheduledPushes(): Promise<number> {
  if (global.__kufcDispatchLock) return 0;
  global.__kufcDispatchLock = true;

  try {
    const db = await getDb();
    const nowIso = new Date().toISOString();

    const due = await db
      .prepare(
        `SELECT id, club_status, title, message, session_time
         FROM notifications
         WHERE push_sent = 0
           AND (scheduled_at = '' OR scheduled_at <= ?)`
      )
      .all<{
        id: string;
        club_status: "OPEN" | "CLOSED" | "INFO";
        title: string;
        message: string;
        session_time: string;
      }>(nowIso);

    if (due.length === 0) return 0;

    await db.batch(
      due.map((item) => ({
        sql: "UPDATE notifications SET push_sent = 1 WHERE id = ?",
        args: [item.id],
      }))
    );

    for (const item of due) {
      const parts = [
        item.session_time ? `Time: ${item.session_time}` : "",
        item.message?.trim() || "",
      ].filter(Boolean);

      await sendPushToAll({
        title: `KUFC · ${item.title}`,
        body: parts.join(" — ") || `Club status: ${item.club_status}`,
        url: "/",
        tag: `kufc-${item.id}`,
      });
    }

    return due.length;
  } finally {
    global.__kufcDispatchLock = false;
  }
}

/**
 * Ensures one background interval checks due scheduled notifications every 15s
 * on long-running local/Node hosts (disabled on Vercel serverless).
 */
export function ensurePushScheduler() {
  if (process.env.VERCEL || global.__kufcPushTimer) return;
  global.__kufcPushTimer = setInterval(() => {
    void dispatchDueScheduledPushes();
  }, 15000);
}
