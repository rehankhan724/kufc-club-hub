import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = await getDb();
  const today = new Date().toISOString().slice(0, 10);
  const nowIso = new Date().toISOString();

  const [
    playerStats,
    announcements,
    surprises,
    featuredSchedule,
    allSchedules,
    upcomingTournaments,
    pendingPromotions,
    bestPlayers,
    feeSummary,
    todayAttendance,
    dailyMessages,
    latestBroadcast,
  ] = await Promise.all([
    db
      .prepare(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN group_tier = 'A' THEN 1 ELSE 0 END) as groupA,
          SUM(CASE WHEN group_tier = 'B' THEN 1 ELSE 0 END) as groupB,
          SUM(CASE WHEN group_tier = 'C' THEN 1 ELSE 0 END) as groupC,
          SUM(CASE WHEN is_starter_placeholder = 1 THEN 1 ELSE 0 END) as starterCount
        FROM players WHERE category != 'OLD'`
      )
      .get(),
    db.prepare("SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC LIMIT 8").all(),
    db.prepare("SELECT * FROM surprises ORDER BY created_at DESC LIMIT 6").all(),
    db
      .prepare(
        `SELECT s.*, l.name as location_name, l.maps_url as location_maps
         FROM schedules s
         LEFT JOIN locations l ON s.location_id = l.id
         ORDER BY s.is_next_featured DESC LIMIT 1`
      )
      .get(),
    db
      .prepare(
        `SELECT s.*, l.name as location_name
         FROM schedules s
         LEFT JOIN locations l ON s.location_id = l.id
         ORDER BY s.id ASC`
      )
      .all(),
    db
      .prepare(
        "SELECT * FROM tournaments ORDER BY CASE status WHEN 'ONGOING' THEN 0 WHEN 'UPCOMING' THEN 1 ELSE 2 END, start_date DESC LIMIT 6"
      )
      .all(),
    db
      .prepare(
        `SELECT pr.*, p.name as player_name, p.position as player_position, p.jersey_number
         FROM promotions pr
         JOIN players p ON pr.player_id = p.id
         ORDER BY pr.created_at DESC LIMIT 5`
      )
      .all(),
    db
      .prepare("SELECT * FROM players WHERE is_best_player = 1 ORDER BY goals + assists DESC LIMIT 4")
      .all(),
    db
      .prepare(
        `SELECT
          SUM(CASE WHEN payment_status = 'PAID' THEN 1 ELSE 0 END) as paidCount,
          SUM(CASE WHEN payment_status != 'PAID' THEN 1 ELSE 0 END) as dueCount,
          SUM(CASE WHEN registration_status = 'PENDING' THEN 1 ELSE 0 END) as pendingRegistrations
         FROM fees_and_registrations`
      )
      .get(),
    db
      .prepare(
        `SELECT
          COUNT(*) as totalMarked,
          SUM(CASE WHEN status = 'PRESENT' OR status = 'LATE' THEN 1 ELSE 0 END) as presentCount
         FROM attendance WHERE session_date = ?`
      )
      .get(today),
    db.prepare("SELECT * FROM daily_messages ORDER BY created_at DESC LIMIT 5").all(),
    db
      .prepare(
        `SELECT * FROM notifications
         WHERE scheduled_at = '' OR scheduled_at <= ?
         ORDER BY COALESCE(NULLIF(scheduled_at, ''), created_at) DESC
         LIMIT 1`
      )
      .get(nowIso),
  ]);

  return NextResponse.json({
    playerStats,
    announcements,
    surprises,
    featuredSchedule,
    allSchedules,
    upcomingTournaments,
    pendingPromotions,
    bestPlayers,
    feeSummary,
    todayAttendance,
    dailyMessages,
    latestBroadcast,
  });
}
