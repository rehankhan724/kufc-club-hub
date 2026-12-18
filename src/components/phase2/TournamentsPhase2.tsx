"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Trophy,
  Bus,
  Clock,
  MapPin,
  Plus,
  ExternalLink,
  CheckSquare,
  Save,
  Calendar,
  Swords,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import type {
  ClubLocation,
  LineupSlot,
  Player,
  ScheduleSession,
  Tournament,
  TournamentMatch,
} from "@/lib/types";

type MatchTab = "AWAY" | "HOSTED" | "TIMINGS" | "LOCATIONS";

export default function TournamentsPage() {
  const { role, showToast } = useApp();
  const [tab, setTab] = useState<MatchTab>("AWAY");

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [matches, setMatches] = useState<TournamentMatch[]>([]);
  const [schedules, setSchedules] = useState<ScheduleSession[]>([]);
  const [locations, setLocations] = useState<ClubLocation[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [lineupSlots, setLineupSlots] = useState<LineupSlot[]>([]);
  const [lineupTitle, setLineupTitle] = useState("KUFC Matchday Lineup");
  const [loading, setLoading] = useState(true);

  // Add Tournament Modal
  const [showAddTour, setShowAddTour] = useState(false);
  const [newTour, setNewTour] = useState({
    title: "",
    kind: "AWAY_TOUR" as "HOSTED" | "AWAY_TOUR",
    club_code: "KUFC" as const,
    city: "",
    venue: "",
    start_date: "2026-12-28",
    end_date: "2026-12-29",
    travel_info: "",
    banner_note: "",
  });

  // Add Match Modal
  const [matchTourId, setMatchTourId] = useState<string | null>(null);
  const [newMatch, setNewMatch] = useState({
    stage: "Group A",
    home_team: "Khajrana United FC",
    away_team: "",
    match_date: "2026-12-20",
    match_time: "06:30 PM",
    venue: "Indore",
  });

  // Add Location Modal
  const [showAddLoc, setShowAddLoc] = useState(false);
  const [newLoc, setNewLoc] = useState({
    name: "",
    city: "",
    kind: "AWAY_CITY" as "HOME_GROUND" | "TURF" | "AWAY_CITY",
    surface: "Outdoor Ground",
    distance_from_indore: "",
    landmark: "",
  });

  const loadAll = useCallback(async () => {
    try {
      const [tRes, sRes, lRes, pRes, lnRes] = await Promise.all([
        fetch("/api/tournaments", { cache: "no-store" }),
        fetch("/api/schedules", { cache: "no-store" }),
        fetch("/api/locations", { cache: "no-store" }),
        fetch("/api/players", { cache: "no-store" }),
        fetch("/api/lineups", { cache: "no-store" }),
      ]);

      if (tRes.ok) {
        const tJson = await tRes.json();
        setTournaments(tJson.tournaments || []);
        setMatches(tJson.matches || []);
      }
      if (sRes.ok) setSchedules((await sRes.json()).schedules || []);
      if (lRes.ok) setLocations((await lRes.json()).locations || []);
      if (pRes.ok) setPlayers((await pRes.json()).players || []);
      if (lnRes.ok) {
        const lnJson = await lnRes.json();
        if (lnJson.lineup) {
          setLineupTitle(lnJson.lineup.match_title);
          try {
            setLineupSlots(JSON.parse(lnJson.lineup.slots_json));
          } catch {
            setLineupSlots([]);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const awayTournaments = tournaments.filter((t) => t.kind === "AWAY_TOUR");
  const hostedTournaments = tournaments.filter((t) => t.kind === "HOSTED");

  const handleCreateTour = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tournaments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newTour),
    });
    if (res.ok) {
      setShowAddTour(false);
      setNewTour({
        title: "",
        kind: "AWAY_TOUR",
        club_code: "KUFC",
        city: "",
        venue: "",
        start_date: "2026-12-28",
        end_date: "2026-12-29",
        travel_info: "",
        banner_note: "",
      });
      showToast("Tournament / Tour Added!");
      loadAll();
    }
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchTourId) return;
    const res = await fetch("/api/tournaments/matches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newMatch, tournament_id: matchTourId }),
    });
    if (res.ok) {
      setMatchTourId(null);
      setNewMatch({
        stage: "Group A",
        home_team: "Khajrana United FC",
        away_team: "",
        match_date: "2026-12-20",
        match_time: "06:30 PM",
        venue: "Indore",
      });
      showToast("Fixture Added!");
      loadAll();
    }
  };

  const handleQuickScore = async (m: TournamentMatch, side: "home" | "away", delta: number) => {
    const h = Math.max(0, (m.home_score ?? 0) + (side === "home" ? delta : 0));
    const a = Math.max(0, (m.away_score ?? 0) + (side === "away" ? delta : 0));
    const res = await fetch("/api/tournaments/matches", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: m.id,
        home_score: h,
        away_score: a,
        status: m.status === "UPCOMING" ? "LIVE" : m.status,
      }),
    });
    if (res.ok) loadAll();
  };

  const handleFinishMatch = async (m: TournamentMatch) => {
    const res = await fetch("/api/tournaments/matches", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: m.id, status: m.status === "FT" ? "LIVE" : "FT" }),
    });
    if (res.ok) {
      showToast("Match status updated");
      loadAll();
    }
  };

  const handleSaveLineup = async () => {
    const res = await fetch("/api/lineups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        match_title: lineupTitle,
        format: "5v5",
        formation: "1-2-1 Diamond",
        slots: lineupSlots,
      }),
    });
    if (res.ok) showToast("Starting Lineup Saved!");
  };

  const handleAddLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newLoc),
    });
    if (res.ok) {
      setShowAddLoc(false);
      setNewLoc({
        name: "",
        city: "",
        kind: "AWAY_CITY",
        surface: "Outdoor Ground",
        distance_from_indore: "",
        landmark: "",
      });
      showToast("Ground / City Added!");
      loadAll();
    }
  };

  const renderTournamentCards = (list: Tournament[]) => (
    <div className="space-y-5">
      {list.map((t) => {
        const tMatches = matches.filter((m) => m.tournament_id === t.id);
        let checklist: string[] = [];
        try {
          checklist = JSON.parse(t.checklist_json || "[]");
        } catch {
          checklist = [];
        }

        return (
          <div
            key={t.id}
            className="overflow-hidden rounded-3xl border border-white/[0.09] bg-[#0D131E]"
          >
            <div className="border-b border-white/[0.08] bg-gradient-to-r from-[#0F5CA8]/20 to-transparent p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md px-2.5 py-0.5 font-mono-num text-[10px] font-bold ${
                      t.kind === "HOSTED"
                        ? "bg-[#F2B705] text-[#070A0F]"
                        : "bg-[#0F5CA8] text-white"
                    }`}
                  >
                    {t.kind === "HOSTED" ? "HOSTED BY KUFC" : `OUTSTATION · ${t.city.toUpperCase()}`}
                  </span>
                  <span className="rounded-md border border-white/10 px-2 py-0.5 text-[10px] font-bold text-[#CBD5E1]">
                    {t.status}
                  </span>
                  <span className="font-mono-num text-xs text-[#8B98AD]">
                    <Calendar className="mr-1 inline h-3.5 w-3.5" />
                    {t.start_date} → {t.end_date}
                  </span>
                </div>

                {role === "COACH" && (
                  <button
                    onClick={() => {
                      setMatchTourId(t.id);
                      setNewMatch((prev) => ({ ...prev, venue: t.venue }));
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0F5CA8] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Fixture
                  </button>
                )}
              </div>

              <h2 className="mt-2.5 font-display text-2xl font-extrabold uppercase tracking-wide text-white sm:text-3xl">
                {t.title}
              </h2>
              <p className="mt-1 text-xs text-[#94A3B8]">
                <MapPin className="mr-1 inline h-3.5 w-3.5 text-[#F2B705]" />
                {t.venue} ({t.city}) · <span className="text-[#F2B705]">{t.result_summary}</span>
              </p>
            </div>

            <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-12">
              {/* Travel & Checklist */}
              <div className="min-w-0 space-y-3 lg:col-span-5">
                <div className="rounded-2xl border border-white/[0.07] bg-[#080C14] p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#68B2FF]">
                    {t.kind === "AWAY_TOUR" ? "Travel & Reporting Plan" : "Tournament Brief"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                    {t.travel_info || t.banner_note}
                  </p>
                </div>

                {checklist.length > 0 && (
                  <div className="rounded-2xl border border-white/[0.07] bg-[#080C14] p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#F2B705]">
                      Player Kit & ID Checklist
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {checklist.map((item, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#CBD5E1]"
                        >
                          <CheckSquare className="h-3 w-3 text-emerald-400" /> {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Fixtures & Live Scores */}
              <div className="min-w-0 space-y-2.5 lg:col-span-7">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8B98AD]">
                  Fixtures & Results
                </p>
                {tMatches.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 p-5 text-center text-xs text-[#64748B]">
                    Fixtures will be posted soon by Coach Ubed R Khan.
                  </div>
                ) : (
                  tMatches.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-white/[0.08] bg-[#080C14] p-3.5"
                    >
                      <div className="flex items-center justify-between text-[10px] text-[#8B98AD]">
                        <span className="font-bold uppercase text-[#68B2FF]">{m.stage}</span>
                        <span className="font-mono-num">
                          {m.match_date} · {m.match_time}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="flex-1 text-right text-xs font-bold text-white sm:text-sm">
                          {m.home_team}
                        </span>

                        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0D131E] px-3 py-1 font-display text-xl font-extrabold text-[#F2B705]">
                          <span>{m.home_score ?? "-"}</span>
                          <span className="text-xs text-[#64748B]">:</span>
                          <span>{m.away_score ?? "-"}</span>
                        </div>

                        <span className="flex-1 text-left text-xs font-bold text-white sm:text-sm">
                          {m.away_team}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                        <span className="text-[11px] text-[#8B98AD]">
                          {m.scorers_note || m.venue}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                              m.status === "LIVE"
                                ? "bg-red-500/20 text-red-300"
                                : m.status === "FT"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-white/10 text-[#CBD5E1]"
                            }`}
                          >
                            {m.status}
                          </span>
                          {role === "COACH" && (
                            <>
                              <button
                                onClick={() => handleQuickScore(m, "home", 1)}
                                className="rounded bg-[#0F5CA8]/40 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#0F5CA8] cursor-pointer"
                              >
                                +Home
                              </button>
                              <button
                                onClick={() => handleQuickScore(m, "away", 1)}
                                className="rounded bg-[#0F5CA8]/40 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-[#0F5CA8] cursor-pointer"
                              >
                                +Away
                              </button>
                              <button
                                onClick={() => handleFinishMatch(m)}
                                className="rounded bg-[#F2B705]/20 px-2 py-0.5 text-[10px] font-bold text-[#F2B705] hover:bg-[#F2B705] hover:text-[#070A0F] cursor-pointer"
                              >
                                {m.status === "FT" ? "Reopen" : "Mark FT"}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#F2B705]">
            Tours · Cups · Timings · Grounds
          </span>
          <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
            Matchday & Tours
          </h1>
        </div>

        {role === "COACH" && (
          <div className="flex gap-2">
            <button
              onClick={() => setShowAddTour(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F2B705] px-4 py-2 text-xs font-bold text-[#070A0F] hover:bg-[#FFD147] cursor-pointer"
            >
              <Plus className="h-4 w-4" /> New Tournament / Tour
            </button>
          </div>
        )}
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-3">
        {(
          [
            { id: "AWAY", label: "Out-of-Indore Tours", icon: Bus },
            { id: "HOSTED", label: "Hosted By Our Club", icon: Trophy },
            { id: "TIMINGS", label: "Practice, Game Day & Lineup", icon: Clock },
            { id: "LOCATIONS", label: "Grounds & Locations", icon: MapPin },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                active
                  ? "bg-[#0F5CA8] text-white"
                  : "border border-white/[0.08] bg-[#0D131E] text-[#8B98AD] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-[#0D131E]" />
      ) : tab === "AWAY" ? (
        renderTournamentCards(awayTournaments)
      ) : tab === "HOSTED" ? (
        renderTournamentCards(hostedTournaments)
      ) : tab === "TIMINGS" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Weekly Schedule Table */}
          <div className="min-w-0 space-y-3 lg:col-span-7">
            <h2 className="font-display text-2xl font-bold uppercase text-white">
              Club Practice Timings & Game Day
            </h2>
            {schedules.map((s) => (
              <div
                key={s.id}
                className="rounded-2xl border border-white/[0.08] bg-[#0D131E] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                      s.session_type === "GAME_DAY"
                        ? "bg-[#F2B705]/20 text-[#F2B705]"
                        : "bg-[#0F5CA8]/30 text-[#7CC0FF]"
                    }`}
                  >
                    {s.session_type.replace("_", " ")} · GROUP {s.group_tier}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-white">
                    {s.start_time} – {s.end_time}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-white">{s.title}</h3>
                <p className="mt-1 text-xs text-[#94A3B8]">{s.coach_focus}</p>
                <div className="mt-3 flex flex-wrap gap-3 border-t border-white/[0.06] pt-2.5 text-[11px] text-[#CBD5E1]">
                  <span>Days: {s.day_of_week}</span>
                  <span>Report: {s.reporting_time}</span>
                  <span>Kit: {s.kit_color}</span>
                  <span>Ground: {s.location_name}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Interactive Tactical Pitch Lineup Builder */}
          <div className="min-w-0 space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase text-white">
                <Swords className="h-5 w-5 text-[#F2B705]" /> Tactical Lineup
              </h2>
              {role === "COACH" && (
                <button
                  onClick={handleSaveLineup}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F2B705] px-3 py-1.5 text-xs font-bold text-[#070A0F] cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" /> Save Lineup
                </button>
              )}
            </div>

            <div className="rounded-3xl border border-emerald-500/30 bg-[#0A1F14] p-4">
              <input
                value={lineupTitle}
                disabled={role !== "COACH"}
                onChange={(e) => setLineupTitle(e.target.value)}
                className="mb-3 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-center font-display text-lg font-bold text-white outline-none"
              />

              {/* Pitch SVG Backdrop */}
              <div className="relative h-88 w-full overflow-hidden rounded-2xl border-2 border-white/25 bg-gradient-to-b from-[#0E3A21] via-[#0B2D1A] to-[#0E3A21]">
                {/* Halfway line & circle */}
                <div className="absolute inset-x-0 top-1/2 h-px bg-white/25" />
                <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25" />
                <div className="absolute left-1/2 top-0 h-12 w-32 -translate-x-1/2 border-b border-x border-white/25" />
                <div className="absolute bottom-0 left-1/2 h-12 w-32 -translate-x-1/2 border-t border-x border-white/25" />

                {lineupSlots.map((slot, idx) => {
                  const assigned = players.find((p) => p.id === slot.playerId);
                  return (
                    <div
                      key={slot.slot}
                      style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 text-center"
                    >
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#F2B705] bg-[#070A0F] font-display text-sm font-extrabold text-[#F2B705] shadow-lg">
                        {assigned ? `#${assigned.jersey_number}` : slot.label}
                      </div>
                      {role === "COACH" ? (
                        <select
                          value={slot.playerId || ""}
                          onChange={(e) => {
                            const next = [...lineupSlots];
                            next[idx] = { ...slot, playerId: e.target.value || null };
                            setLineupSlots(next);
                          }}
                          className="mt-1 max-w-28 rounded bg-black/85 px-1.5 py-0.5 text-[10px] font-semibold text-white outline-none"
                        >
                          <option value="">{slot.label}</option>
                          {players
                            .filter((p) => p.category !== "OLD")
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                #{p.jersey_number} {p.name.split(" ")[0]}
                              </option>
                            ))}
                        </select>
                      ) : (
                        <span className="mt-1 inline-block rounded bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white">
                          {assigned ? assigned.name.split(" ")[0] : slot.label}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* LOCATIONS & GROUNDS */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold uppercase text-white">
              Indore Home Grounds & Away Tour Cities
            </h2>
            {role === "COACH" && (
              <button
                onClick={() => setShowAddLoc((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#0D131E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0F5CA8] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Location
              </button>
            )}
          </div>

          {showAddLoc && role === "COACH" && (
            <form
              onSubmit={handleAddLocation}
              className="grid gap-3 rounded-2xl border border-[#1D76D2]/35 bg-[#0D131E] p-4 sm:grid-cols-3"
            >
              <input
                value={newLoc.name}
                onChange={(e) => setNewLoc({ ...newLoc, name: e.target.value })}
                placeholder="Ground / Stadium Name"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
              <input
                value={newLoc.city}
                onChange={(e) => setNewLoc({ ...newLoc, city: e.target.value })}
                placeholder="City (e.g. Dewas, Ujjain)"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
              <input
                value={newLoc.distance_from_indore}
                onChange={(e) => setNewLoc({ ...newLoc, distance_from_indore: e.target.value })}
                placeholder="Distance from Indore"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="sm:col-span-3 rounded-xl bg-[#0F5CA8] py-2 text-xs font-bold text-white"
              >
                Save Location
              </button>
            </form>
          )}

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {locations.map((loc) => (
              <div
                key={loc.id}
                className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D131E] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                        loc.kind === "AWAY_CITY"
                          ? "bg-[#0F5CA8]/30 text-[#7CC0FF]"
                          : "bg-[#F2B705]/20 text-[#F2B705]"
                      }`}
                    >
                      {loc.kind.replace("_", " ")}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#8B98AD]">
                      {loc.distance_from_indore}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold text-white">{loc.name}</h3>
                  <p className="text-xs font-semibold text-[#68B2FF]">{loc.city}</p>
                  <p className="mt-1.5 text-xs text-[#94A3B8]">{loc.address}</p>
                  <div className="mt-3 space-y-1 text-[11px] text-[#CBD5E1]">
                    <p>Surface: {loc.surface}</p>
                    {loc.landmark && <p>Landmark: {loc.landmark}</p>}
                    {loc.timings_note && <p>Timings: {loc.timings_note}</p>}
                  </div>
                </div>

                {loc.maps_url && (
                  <a
                    href={loc.maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-bold text-white hover:bg-[#0F5CA8]"
                  >
                    Open Google Maps <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Tournament Modal */}
      {showAddTour && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateTour}
            className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#0D131E] p-6 space-y-3"
          >
            <h2 className="font-display text-2xl font-bold uppercase text-white">
              Add Tournament or Outstation Tour
            </h2>
            <input
              value={newTour.title}
              onChange={(e) => setNewTour({ ...newTour, title: e.target.value })}
              placeholder="Tournament Name"
              className="w-full rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newTour.kind}
                onChange={(e) =>
                  setNewTour({ ...newTour, kind: e.target.value as "HOSTED" | "AWAY_TOUR" })
                }
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              >
                <option value="AWAY_TOUR">Away Tour (Out of Indore)</option>
                <option value="HOSTED">Hosted by Our Club</option>
              </select>
              <select
                value={newTour.club_code}
                onChange={(e) =>
                  setNewTour({ ...newTour, club_code: e.target.value as "KUFC" })
                }
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              >
                <option value="KUFC">Khajrana United FC</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                value={newTour.city}
                onChange={(e) => setNewTour({ ...newTour, city: e.target.value })}
                placeholder="City (e.g. Ashta, Gujarat)"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
              <input
                value={newTour.venue}
                onChange={(e) => setNewTour({ ...newTour, venue: e.target.value })}
                placeholder="Ground / Arena"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={newTour.start_date}
                onChange={(e) => setNewTour({ ...newTour, start_date: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
              <input
                type="date"
                value={newTour.end_date}
                onChange={(e) => setNewTour({ ...newTour, end_date: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
            </div>
            <textarea
              value={newTour.travel_info}
              onChange={(e) => setNewTour({ ...newTour, travel_info: e.target.value })}
              placeholder="Travel departure time, transport & coach instructions..."
              rows={2}
              className="w-full rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddTour(false)}
                className="px-4 py-2 text-xs text-[#8B98AD]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#F2B705] px-5 py-2 text-xs font-bold text-[#070A0F]"
              >
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Match Modal */}
      {matchTourId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateMatch}
            className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0D131E] p-6 space-y-3"
          >
            <h2 className="font-display text-2xl font-bold uppercase text-white">
              Add Match Fixture
            </h2>
            <input
              value={newMatch.stage}
              onChange={(e) => setNewMatch({ ...newMatch, stage: e.target.value })}
              placeholder="Stage (e.g. Quarter Final)"
              className="w-full rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={newMatch.home_team}
                onChange={(e) => setNewMatch({ ...newMatch, home_team: e.target.value })}
                placeholder="Home Team"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
              <input
                value={newMatch.away_team}
                onChange={(e) => setNewMatch({ ...newMatch, away_team: e.target.value })}
                placeholder="Opponent Team"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={newMatch.match_date}
                onChange={(e) => setNewMatch({ ...newMatch, match_date: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
              <input
                value={newMatch.match_time}
                onChange={(e) => setNewMatch({ ...newMatch, match_time: e.target.value })}
                placeholder="06:30 PM"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMatchTourId(null)}
                className="px-4 py-2 text-xs text-[#8B98AD]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0F5CA8] px-5 py-2 text-xs font-bold text-white"
              >
                Save Fixture
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
