import { createClient, type Client, type InValue } from "@libsql/client";
import fs from "node:fs";
import path from "node:path";
import { seedDatabase } from "./seed";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "kufc.db");

export type SqlArg = InValue | undefined;

export interface DbStatement {
  get: <T = Record<string, unknown>>(...args: SqlArg[]) => Promise<T | undefined>;
  all: <T = Record<string, unknown>>(...args: SqlArg[]) => Promise<T[]>;
  run: (...args: SqlArg[]) => Promise<{ changes: number; lastInsertRowid?: number | bigint }>;
}

export interface DbAdapter {
  exec: (sql: string) => Promise<void>;
  prepare: (sql: string) => DbStatement;
  batch: (statements: Array<{ sql: string; args?: SqlArg[] }>) => Promise<void>;
}

declare global {
  var __kufcDbAdapter: DbAdapter | undefined;
  var __kufcDbInitPromise: Promise<DbAdapter> | undefined;
}

function normalizeArgs(args: SqlArg[]): InValue[] {
  return args.map((v) => (v === undefined ? null : v));
}

function createAdapter(client: Client): DbAdapter {
  return {
    exec: async (sql: string) => {
      await client.executeMultiple(sql);
    },
    prepare: (sql: string) => ({
      get: async <T = Record<string, unknown>>(...args: SqlArg[]) => {
        const res = await client.execute({ sql, args: normalizeArgs(args) });
        return res.rows[0] as unknown as T | undefined;
      },
      all: async <T = Record<string, unknown>>(...args: SqlArg[]) => {
        const res = await client.execute({ sql, args: normalizeArgs(args) });
        return res.rows as unknown as T[];
      },
      run: async (...args: SqlArg[]) => {
        const res = await client.execute({ sql, args: normalizeArgs(args) });
        return {
          changes: res.rowsAffected,
          lastInsertRowid: res.lastInsertRowid,
        };
      },
    }),
    batch: async (statements: Array<{ sql: string; args?: SqlArg[] }>) => {
      if (statements.length === 0) return;
      await client.batch(
        statements.map((s) => ({
          sql: s.sql,
          args: normalizeArgs(s.args || []),
        })),
        "write"
      );
    },
  };
}

async function ensureSchema(db: DbAdapter, isRemote: boolean) {
  if (!isRemote) {
    try {
      await db.exec("PRAGMA journal_mode = WAL;");
    } catch {
      // Ignore if environment disallows WAL pragma
    }
  }
  await db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      club_code TEXT NOT NULL DEFAULT 'KUFC',
      name TEXT NOT NULL,
      age INTEGER NOT NULL,
      jersey_number INTEGER NOT NULL,
      position TEXT NOT NULL,
      group_tier TEXT NOT NULL DEFAULT 'C',
      category TEXT NOT NULL DEFAULT 'PRESENT',
      promotion_status TEXT NOT NULL DEFAULT 'NONE',
      promotion_target TEXT,
      promotion_note TEXT NOT NULL DEFAULT '',
      is_best_player INTEGER NOT NULL DEFAULT 0,
      award_title TEXT NOT NULL DEFAULT '',
      photo_url TEXT NOT NULL DEFAULT '',
      matches_played INTEGER NOT NULL DEFAULT 0,
      goals INTEGER NOT NULL DEFAULT 0,
      assists INTEGER NOT NULL DEFAULT 0,
      joined_year INTEGER NOT NULL DEFAULT 2024,
      phone TEXT NOT NULL DEFAULT '',
      guardian_phone TEXT NOT NULL DEFAULT '',
      blood_group TEXT NOT NULL DEFAULT '',
      jersey_size TEXT NOT NULL DEFAULT 'M',
      is_starter_placeholder INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS promotions (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      from_group TEXT NOT NULL,
      to_group TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'WATCHLIST',
      meeting_date TEXT NOT NULL,
      coach_remarks TEXT NOT NULL DEFAULT '',
      approved_by TEXT NOT NULL DEFAULT 'Ubed R Khan & Committee',
      created_at TEXT NOT NULL,
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      kind TEXT NOT NULL,
      club_code TEXT NOT NULL DEFAULT 'KUFC',
      city TEXT NOT NULL,
      venue TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'UPCOMING',
      result_summary TEXT NOT NULL DEFAULT '',
      travel_info TEXT NOT NULL DEFAULT '',
      checklist_json TEXT NOT NULL DEFAULT '[]',
      squad_ids_json TEXT NOT NULL DEFAULT '[]',
      banner_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tournament_matches (
      id TEXT PRIMARY KEY,
      tournament_id TEXT NOT NULL,
      stage TEXT NOT NULL,
      home_team TEXT NOT NULL,
      away_team TEXT NOT NULL,
      home_score INTEGER,
      away_score INTEGER,
      match_date TEXT NOT NULL,
      match_time TEXT NOT NULL,
      venue TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'UPCOMING',
      scorers_note TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS locations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      kind TEXT NOT NULL,
      address TEXT NOT NULL,
      surface TEXT NOT NULL,
      timings_note TEXT NOT NULL DEFAULT '',
      maps_url TEXT NOT NULL DEFAULT '',
      landmark TEXT NOT NULL DEFAULT '',
      distance_from_indore TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS schedules (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      session_type TEXT NOT NULL,
      group_tier TEXT NOT NULL,
      day_of_week TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      reporting_time TEXT NOT NULL,
      kit_color TEXT NOT NULL,
      location_id TEXT NOT NULL,
      coach_focus TEXT NOT NULL DEFAULT '',
      is_next_featured INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      player_id TEXT NOT NULL,
      session_date TEXT NOT NULL,
      session_type TEXT NOT NULL DEFAULT 'PRACTICE',
      group_tier TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PRESENT',
      note TEXT NOT NULL DEFAULT '',
      UNIQUE(player_id, session_date, session_type),
      FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS fees_and_registrations (
      id TEXT PRIMARY KEY,
      player_id TEXT,
      applicant_name TEXT NOT NULL,
      age INTEGER NOT NULL,
      phone TEXT NOT NULL,
      guardian_phone TEXT NOT NULL DEFAULT '',
      preferred_group TEXT NOT NULL DEFAULT 'C',
      preferred_position TEXT NOT NULL DEFAULT 'MID',
      jersey_size TEXT NOT NULL DEFAULT 'M',
      blood_group TEXT NOT NULL DEFAULT '',
      fee_month TEXT NOT NULL,
      fee_date TEXT NOT NULL DEFAULT '',
      amount INTEGER NOT NULL DEFAULT 800,
      payment_method TEXT NOT NULL DEFAULT 'CASH',
      payment_status TEXT NOT NULL DEFAULT 'UNPAID',
      registration_status TEXT NOT NULL DEFAULT 'PENDING',
      receipt_no TEXT NOT NULL DEFAULT '',
      paid_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'CLUB',
      pinned INTEGER NOT NULL DEFAULT 0,
      author TEXT NOT NULL DEFAULT 'Coach Ubed R Khan',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS surprises (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      teaser TEXT NOT NULL,
      reveal_details TEXT NOT NULL,
      reward_badge TEXT NOT NULL DEFAULT 'CLUB SURPRISE',
      drop_date TEXT NOT NULL,
      is_revealed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_items (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      album TEXT NOT NULL DEFAULT 'MATCHDAY',
      media_type TEXT NOT NULL DEFAULT 'IMAGE',
      file_url TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL DEFAULT 0,
      tournament_id TEXT,
      uploaded_by TEXT NOT NULL DEFAULT 'Club Media Desk',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS history_milestones (
      id TEXT PRIMARY KEY,
      year TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      description TEXT NOT NULL,
      club_code TEXT NOT NULL DEFAULT 'BOTH',
      highlight_badge TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS lineups (
      id TEXT PRIMARY KEY,
      match_title TEXT NOT NULL,
      format TEXT NOT NULL DEFAULT '5v5',
      formation TEXT NOT NULL DEFAULT '1-2-1',
      slots_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      identifier TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'PLAYER',
      player_id TEXT,
      club_code TEXT NOT NULL DEFAULT 'KUFC',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS daily_messages (
      id TEXT PRIMARY KEY,
      club_status TEXT NOT NULL DEFAULT 'OPEN',
      headline TEXT NOT NULL,
      session_time TEXT NOT NULL,
      notes_json TEXT NOT NULL DEFAULT '[]',
      author TEXT NOT NULL DEFAULT 'Ubed Bhai',
      message_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_rsvps (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      rsvp_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'GOING',
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, rsvp_date)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      club_status TEXT NOT NULL DEFAULT 'OPEN',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      session_time TEXT NOT NULL DEFAULT '',
      notes_json TEXT NOT NULL DEFAULT '[]',
      requires_reply INTEGER NOT NULL DEFAULT 1,
      scheduled_at TEXT NOT NULL DEFAULT '',
      sender TEXT NOT NULL DEFAULT 'Coach Ubed R Khan',
      push_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      endpoint TEXT NOT NULL UNIQUE,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notification_replies (
      id TEXT PRIMARY KEY,
      notification_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      player_grade TEXT NOT NULL DEFAULT '',
      reply TEXT NOT NULL,
      coach_seen INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(notification_id, user_id),
      FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE
    );
  `);

  const cols = await db.prepare("PRAGMA table_info(notifications)").all<{ name: string }>();
  const colNames = new Set(cols.map((c) => c.name));
  if (!colNames.has("club_status")) {
    await db.exec("ALTER TABLE notifications ADD COLUMN club_status TEXT NOT NULL DEFAULT 'OPEN'");
  }
  if (!colNames.has("notes_json")) {
    await db.exec("ALTER TABLE notifications ADD COLUMN notes_json TEXT NOT NULL DEFAULT '[]'");
  }
  if (!colNames.has("requires_reply")) {
    await db.exec("ALTER TABLE notifications ADD COLUMN requires_reply INTEGER NOT NULL DEFAULT 1");
  }
  if (!colNames.has("scheduled_at")) {
    await db.exec("ALTER TABLE notifications ADD COLUMN scheduled_at TEXT NOT NULL DEFAULT ''");
  }
  if (!colNames.has("push_sent")) {
    await db.exec("ALTER TABLE notifications ADD COLUMN push_sent INTEGER NOT NULL DEFAULT 0");
    const nowIso = new Date().toISOString();
    await db
      .prepare("UPDATE notifications SET push_sent = 1 WHERE scheduled_at = '' OR scheduled_at <= ?")
      .run(nowIso);
  }

  const replyCols = await db
    .prepare("PRAGMA table_info(notification_replies)")
    .all<{ name: string }>();
  const replyColNames = new Set(replyCols.map((c) => c.name));
  if (!replyColNames.has("player_grade")) {
    await db.exec("ALTER TABLE notification_replies ADD COLUMN player_grade TEXT NOT NULL DEFAULT ''");
  }
  if (!replyColNames.has("coach_seen")) {
    await db.exec("ALTER TABLE notification_replies ADD COLUMN coach_seen INTEGER NOT NULL DEFAULT 0");
  }

  const feeCols = await db
    .prepare("PRAGMA table_info(fees_and_registrations)")
    .all<{ name: string }>();
  const feeColNames = new Set(feeCols.map((c) => c.name));
  if (!feeColNames.has("payment_method")) {
    await db.exec(
      "ALTER TABLE fees_and_registrations ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'CASH'"
    );
  }
  if (!feeColNames.has("fee_date")) {
    await db.exec("ALTER TABLE fees_and_registrations ADD COLUMN fee_date TEXT NOT NULL DEFAULT ''");
  }
}

async function initDb(): Promise<DbAdapter> {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoToken = process.env.TURSO_AUTH_TOKEN?.trim();
  const isRemote = Boolean(tursoUrl);

  let client: Client;
  if (tursoUrl) {
    client = createClient({
      url: tursoUrl,
      authToken: tursoToken || undefined,
    });
  } else {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    if (!process.env.VERCEL && !fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    const relPath = path.relative(process.cwd(), DB_PATH).replace(/\\/g, "/");
    client = createClient({ url: `file:./${relPath}` });
  }

  const adapter = createAdapter(client);
  await ensureSchema(adapter, isRemote);
  await seedDatabase(adapter);
  global.__kufcDbAdapter = adapter;
  return adapter;
}

export async function getDb(): Promise<DbAdapter> {
  if (global.__kufcDbAdapter) {
    return global.__kufcDbAdapter;
  }
  if (!global.__kufcDbInitPromise) {
    global.__kufcDbInitPromise = initDb().catch((err) => {
      global.__kufcDbInitPromise = undefined;
      throw err;
    });
  }
  return global.__kufcDbInitPromise;
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}
