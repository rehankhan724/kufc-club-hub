export type ClubCode = "KUFC";
export type GroupTier = "A" | "B" | "C";
export type PlayerCategory = "PRESENT" | "OLD" | "GROWING";
export type PromotionStatus = "NONE" | "WATCHLIST" | "COMMITTEE_REVIEW" | "PROMOTED";
export type UserRole = "PUBLIC" | "PLAYER" | "COACH";

export interface Player {
  id: string;
  club_code: ClubCode;
  name: string;
  age: number;
  jersey_number: number;
  position: string;
  group_tier: GroupTier;
  category: PlayerCategory;
  promotion_status: PromotionStatus;
  promotion_target: "A" | "B" | null;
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
  attendance_rate?: number;
}

export interface PromotionRecord {
  id: string;
  player_id: string;
  player_name?: string;
  player_photo?: string;
  player_position?: string;
  from_group: "B" | "C";
  to_group: "A" | "B";
  status: "WATCHLIST" | "COMMITTEE_REVIEW" | "APPROVED";
  meeting_date: string;
  coach_remarks: string;
  approved_by: string;
  created_at: string;
}

export interface Tournament {
  id: string;
  title: string;
  kind: "HOSTED" | "AWAY_TOUR";
  club_code: "KUFC";
  city: string;
  venue: string;
  start_date: string;
  end_date: string;
  status: "UPCOMING" | "ONGOING" | "COMPLETED";
  result_summary: string;
  travel_info: string;
  checklist_json: string;
  squad_ids_json: string;
  banner_note: string;
  created_at: string;
}

export interface TournamentMatch {
  id: string;
  tournament_id: string;
  stage: string;
  home_team: string;
  away_team: string;
  home_score: number | null;
  away_score: number | null;
  match_date: string;
  match_time: string;
  venue: string;
  status: "UPCOMING" | "LIVE" | "FT";
  scorers_note: string;
}

export interface ScheduleSession {
  id: string;
  title: string;
  session_type: "PRACTICE" | "GAME_DAY" | "OFF_DAY" | "FITNESS" | "TRIAL";
  group_tier: "A" | "B" | "C" | "ALL";
  day_of_week: string;
  start_time: string;
  end_time: string;
  reporting_time: string;
  kit_color: string;
  location_id: string;
  location_name?: string;
  coach_focus: string;
  is_next_featured: number;
}

export interface ClubLocation {
  id: string;
  name: string;
  city: string;
  kind: "HOME_GROUND" | "TURF" | "AWAY_CITY";
  address: string;
  surface: string;
  timings_note: string;
  maps_url: string;
  landmark: string;
  distance_from_indore: string;
}

export interface AttendanceRecord {
  id: string;
  player_id: string;
  session_date: string;
  session_type: "PRACTICE" | "MATCH";
  group_tier: GroupTier;
  status: "PRESENT" | "ABSENT" | "LATE" | "INJURED";
  note: string;
}

export interface FeeAndRegistration {
  id: string;
  player_id: string | null;
  applicant_name: string;
  age: number;
  phone: string;
  guardian_phone: string;
  preferred_group: GroupTier;
  preferred_position: string;
  jersey_size: string;
  blood_group: string;
  fee_month: string;
  fee_date?: string;
  amount: number;
  payment_method?: "CASH" | "ONLINE";
  payment_status: "PAID" | "UNPAID" | "DUE" | "OVERDUE";
  registration_status: "APPROVED" | "PENDING";
  receipt_no: string;
  paid_at: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: "CLUB" | "TOURNAMENT" | "PROMOTION" | "EVENT" | "URGENT";
  pinned: number;
  author: string;
  created_at: string;
}

export interface SurpriseDrop {
  id: string;
  title: string;
  teaser: string;
  reveal_details: string;
  reward_badge: string;
  drop_date: string;
  is_revealed: number;
  created_at: string;
}

export interface MediaItem {
  id: string;
  title: string;
  caption: string;
  album: "MATCHDAY" | "PRACTICE" | "AWAY_TOUR" | "TROPHIES" | "SURPRISE";
  media_type: "IMAGE" | "VIDEO" | "OTHER";
  file_url: string;
  original_filename: string;
  mime_type: string;
  file_size: number;
  tournament_id: string | null;
  uploaded_by: string;
  created_at: string;
}

export interface HistoryMilestone {
  id: string;
  year: string;
  title: string;
  subtitle: string;
  description: string;
  club_code: ClubCode;
  highlight_badge: string;
}

export interface LineupSlot {
  slot: string;
  label: string;
  x: number;
  y: number;
  playerId: string | null;
}

export interface LineupPlan {
  id: string;
  match_title: string;
  format: "5v5" | "7v7" | "11v11";
  formation: string;
  slots_json: string;
  updated_at: string;
}

export interface DailyMessage {
  id: string;
  club_status: "OPEN" | "CLOSED";
  headline: string;
  session_time: string;
  notes_json: string;
  author: string;
  message_date: string;
  created_at: string;
}
