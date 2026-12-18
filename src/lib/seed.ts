import type { DbAdapter } from "./db";
import { hashPassword } from "./auth";
import ogPlayers from "./og-players.json";

interface OgPlayerSeed {
  id: string;
  club_code: string;
  name: string;
  age: number;
  jersey_number: number;
  position: string;
  group_tier: string;
  category: string;
  promotion_status: string;
  promotion_target: string | null;
  promotion_note: string;
  is_best_player: number;
  award_title: string;
  photo_url: string;
  matches_played: number;
  goals: number;
  assists: number;
  joined_year: number;
  phone: string;
  guardian_phone: string;
  blood_group: string;
  jersey_size: string;
  is_starter_placeholder: number;
  created_at: string;
}

/**
 * Ensures the Coach account exists for signing in.
 */
export async function seedUsers(db: DbAdapter) {
  const now = new Date().toISOString();

  const existingCoach = await db
    .prepare("SELECT id, name, identifier FROM users WHERE id = 'USR-COACH-01'")
    .get<{ id: string; name: string; identifier: string }>();

  if (!existingCoach) {
    await db
      .prepare(
        `INSERT INTO users (id, name, identifier, password_hash, role, player_id, club_code, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        "USR-COACH-01",
        "Ubed R Khan",
        "ubed@gmail.com",
        hashPassword("ubed1234"),
        "COACH",
        null,
        "BOTH",
        now
      );
  } else {
    if (existingCoach.identifier !== "ubed@gmail.com") {
      await db
        .prepare("UPDATE users SET identifier = ?, password_hash = ? WHERE id = 'USR-COACH-01'")
        .run("ubed@gmail.com", hashPassword("ubed1234"));
    }
    if (existingCoach.name !== "Ubed R Khan") {
      await db.prepare("UPDATE users SET name = 'Ubed R Khan' WHERE id = 'USR-COACH-01'").run();
    }
  }
}

/**
 * On a brand-new cloud database (0 players and not seeded yet),
 * loads all 90 OG KUFC players cleanly in a single batch without ever touching existing data.
 */
export async function seedOgPlayersIfEmpty(db: DbAdapter) {
  const seeded = await db
    .prepare("SELECT value FROM app_settings WHERE key = 'og_players_seeded'")
    .get<{ value: string }>();
  if (seeded?.value === "1") return;

  const countRow = await db.prepare("SELECT COUNT(*) as c FROM players").get<{ c: number }>();
  if (Number(countRow?.c || 0) > 0) {
    await db
      .prepare(
        `INSERT INTO app_settings (key, value) VALUES ('og_players_seeded', '1')
         ON CONFLICT(key) DO NOTHING`
      )
      .run();
    return;
  }

  const players = ogPlayers as OgPlayerSeed[];
  const statements = players.map((p) => ({
    sql: `INSERT OR IGNORE INTO players (
      id, club_code, name, age, jersey_number, position, group_tier, category,
      promotion_status, promotion_target, promotion_note, is_best_player, award_title,
      photo_url, matches_played, goals, assists, joined_year, phone, guardian_phone,
      blood_group, jersey_size, is_starter_placeholder, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      p.id,
      p.club_code || "KUFC",
      p.name,
      p.age,
      p.jersey_number,
      p.position,
      p.group_tier,
      p.category,
      p.promotion_status,
      p.promotion_target,
      p.promotion_note,
      p.is_best_player,
      p.award_title,
      p.photo_url,
      p.matches_played,
      p.goals,
      p.assists,
      p.joined_year,
      p.phone,
      p.guardian_phone,
      p.blood_group,
      p.jersey_size,
      p.is_starter_placeholder,
      p.created_at,
    ],
  }));

  await db.batch(statements);
  await db
    .prepare(
      `INSERT INTO app_settings (key, value) VALUES ('og_players_seeded', '1')
       ON CONFLICT(key) DO UPDATE SET value = '1'`
    )
    .run();
}

export async function seedDatabase(db: DbAdapter) {
  await seedUsers(db);
  await seedOgPlayersIfEmpty(db);
}
