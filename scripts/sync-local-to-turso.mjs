import { DatabaseSync } from "node:sqlite";
import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL?.trim();
const authToken = process.env.TURSO_AUTH_TOKEN?.trim();

if (!url || !authToken) {
  console.error("Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN before running this script.");
  process.exit(1);
}

const local = new DatabaseSync("./data/kufc.db");
const remote = createClient({ url, authToken });

const tables = [
  "players",
  "users",
  "schedules",
  "attendance",
  "fees_and_registrations",
  "notifications",
  "notification_replies",
  "app_settings",
];

for (const table of tables) {
  const rows = local.prepare(`SELECT * FROM ${table}`).all();
  if (rows.length === 0) {
    console.log(`${table}: 0 rows (skipped)`);
    continue;
  }
  const cols = Object.keys(rows[0]);
  const placeholders = cols.map(() => "?").join(", ");
  const sql = `INSERT OR REPLACE INTO ${table} (${cols.join(", ")}) VALUES (${placeholders})`;

  await remote.batch(
    rows.map((row) => ({
      sql,
      args: cols.map((c) => row[c] ?? null),
    })),
    "write"
  );
  console.log(`${table}: synced ${rows.length} rows`);
}

console.log("Local DB -> Turso Cloud sync complete!");
