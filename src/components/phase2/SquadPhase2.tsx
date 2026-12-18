"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Users,
  ArrowUpRight,
  Award,
  TrendingUp,
  History,
  Plus,
  QrCode,
  Search,
  CheckCircle2,
  Trash2,
  Upload,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { PlayerIdModal } from "@/components/PlayerIdModal";
import type { GroupTier, Player, PromotionRecord } from "@/lib/types";

type SquadTab = "ACTIVE" | "PROMOTIONS" | "GROWING" | "BEST" | "OLD";

export default function SquadPage() {
  const { role, showToast } = useApp();
  const [players, setPlayers] = useState<Player[]>([]);
  const [promotions, setPromotions] = useState<PromotionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<SquadTab>("ACTIVE");
  const [groupFilter, setGroupFilter] = useState<"ALL" | GroupTier>("ALL");
  const [search, setSearch] = useState("");
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);

  // Add Player Form Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [newPlayer, setNewPlayer] = useState({
    name: "",
    age: "18",
    jersey_number: "11",
    position: "MID",
    group_tier: "B" as GroupTier,
    category: "PRESENT" as "PRESENT" | "OLD" | "GROWING",
    club_code: "KUFC" as const,
    phone: "",
    guardian_phone: "",
    blood_group: "O+",
    jersey_size: "M",
    photo_url: "",
    award_title: "",
    is_best_player: false,
    promotion_note: "",
  });

  // Committee Promotion Nomination Modal
  const [promoTargetId, setPromoTargetId] = useState("");
  const [promoToGroup, setPromoToGroup] = useState<"A" | "B">("A");
  const [promoRemarks, setPromoRemarks] = useState("");
  const [promoMeetingDate, setPromoMeetingDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const loadData = useCallback(async () => {
    try {
      const [pRes, prRes] = await Promise.all([
        fetch("/api/players", { cache: "no-store" }),
        fetch("/api/promotions", { cache: "no-store" }),
      ]);
      if (pRes.ok) {
        const pJson = await pRes.json();
        setPlayers(pJson.players || []);
      }
      if (prRes.ok) {
        const prJson = await prRes.json();
        setPromotions(prJson.promotions || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredPlayers = useMemo(() => {
    return players.filter((p) => {
      if (tab === "ACTIVE" && p.category === "OLD") return false;
      if (tab === "GROWING" && p.category !== "GROWING" && p.promotion_status === "NONE")
        return false;
      if (tab === "BEST" && !p.is_best_player) return false;
      if (tab === "OLD" && p.category !== "OLD") return false;

      if (tab === "ACTIVE" && groupFilter !== "ALL" && p.group_tier !== groupFilter)
        return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.position.toLowerCase().includes(q) ||
          String(p.jersey_number).includes(q)
        );
      }
      return true;
    });
  }, [players, tab, groupFilter, search]);

  const starterCount = players.filter((p) => p.is_starter_placeholder === 1).length;

  const handlePhotoUpload = async (file: File) => {
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", `Player Photo - ${file.name}`);
      fd.append("album", "MATCHDAY");
      const res = await fetch("/api/media", { method: "POST", body: fd });
      if (res.ok) {
        const json = await res.json();
        setNewPlayer((prev) => ({ ...prev, photo_url: json.item.file_url }));
        showToast("Player photo uploaded!");
      }
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newPlayer,
        age: Number(newPlayer.age),
        jersey_number: Number(newPlayer.jersey_number),
      }),
    });
    if (res.ok) {
      setShowAddModal(false);
      setNewPlayer({
        name: "",
        age: "18",
        jersey_number: "12",
        position: "MID",
        group_tier: "B",
        category: "PRESENT",
        club_code: "KUFC",
        phone: "",
        guardian_phone: "",
        blood_group: "O+",
        jersey_size: "M",
        photo_url: "",
        award_title: "",
        is_best_player: false,
        promotion_note: "",
      });
      showToast("Player Added to Club Database!");
      loadData();
    }
  };

  const handleClearStarters = async () => {
    const res = await fetch("/api/players?clearStarters=true", { method: "DELETE" });
    if (res.ok) {
      showToast("Starter placeholder slots cleared! Ready for real squad.");
      loadData();
    }
  };

  const handleDeletePlayer = async (id: string) => {
    const res = await fetch(`/api/players/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Player removed");
      loadData();
    }
  };

  const handleNominatePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = players.find((p) => p.id === promoTargetId);
    if (!target) return;
    const fromGroup = target.group_tier === "C" ? "C" : "B";
    const res = await fetch("/api/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        player_id: target.id,
        from_group: fromGroup,
        to_group: promoToGroup,
        status: "COMMITTEE_REVIEW",
        meeting_date: promoMeetingDate,
        coach_remarks: promoRemarks || "Recommended by Coach for upper-group promotion.",
      }),
    });
    if (res.ok) {
      setPromoTargetId("");
      setPromoRemarks("");
      showToast("Player queued for Committee Meeting Review!");
      loadData();
    }
  };

  const handlePromotionDecision = async (
    promoId: string,
    status: "COMMITTEE_REVIEW" | "APPROVED"
  ) => {
    const res = await fetch("/api/promotions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: promoId, status }),
    });
    if (res.ok) {
      showToast(
        status === "APPROVED"
          ? "Committee Promotion Approved! Player upgraded & announced."
          : "Moved to Committee Review"
      );
      loadData();
    }
  };

  const promotablePlayers = players.filter(
    (p) => p.category !== "OLD" && (p.group_tier === "C" || p.group_tier === "B")
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#F2B705]">
            Group C · Group B · Group A
          </span>
          <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl">
            Squad & Promotions
          </h1>
        </div>

        {role === "COACH" && (
          <div className="flex flex-wrap gap-2">
            {starterCount > 0 && (
              <button
                onClick={handleClearStarters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-[#CBD5E1] hover:border-red-400/50 hover:text-red-300 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Clear {starterCount} Starter Slots
              </button>
            )}
            <button
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F2B705] px-4 py-2 text-xs font-bold text-[#070A0F] hover:bg-[#FFD147] cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Add Player + Photo
            </button>
          </div>
        )}
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.08] pb-3">
        {(
          [
            { id: "ACTIVE", label: "Present Squad (A/B/C)", icon: Users },
            { id: "PROMOTIONS", label: "Committee Promotions", icon: ArrowUpRight },
            { id: "GROWING", label: "Growing Players", icon: TrendingUp },
            { id: "BEST", label: "Best Players", icon: Award },
            { id: "OLD", label: "Old Players (Legends)", icon: History },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                active
                  ? "bg-[#0F5CA8] text-white shadow-md"
                  : "border border-white/[0.08] bg-[#0D131E] text-[#8B98AD] hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* PROMOTION BOARD TAB */}
      {tab === "PROMOTIONS" ? (
        <div className="space-y-6">
          {/* Committee Rules Explainer */}
          <div className="grid gap-4 rounded-2xl border border-[#F2B705]/30 bg-[#0D131E] p-5 md:grid-cols-3">
            <div>
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono-num text-[10px] font-bold text-emerald-300">
                STAGE 1 · GROUP C
              </span>
              <h3 className="mt-2 font-display text-xl font-bold text-white">
                Beginners & Kids Batch
              </h3>
              <p className="mt-1 text-xs text-[#8B98AD]">
                Naye players aur bacche jo ball control, rules aur basic footwork seekh rahe hain.
              </p>
            </div>
            <div>
              <span className="rounded bg-[#0F5CA8]/30 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#7CC0FF]">
                STAGE 2 · GROUP B
              </span>
              <h3 className="mt-2 font-display text-xl font-bold text-white">
                Developing Match Batch
              </h3>
              <p className="mt-1 text-xs text-[#8B98AD]">
                Jo players achha khelne lagte hain aur tactical awareness show karte hain.
              </p>
            </div>
            <div>
              <span className="rounded bg-[#F2B705]/20 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#F2B705]">
                STAGE 3 · GROUP A (15–30)
              </span>
              <h3 className="mt-2 font-display text-xl font-bold text-white">
                Senior Competitive Squad
              </h3>
              <p className="mt-1 text-xs text-[#8B98AD]">
                Committee meeting approval ke baad top squad jo Indore & Outstation tournaments khelti hai.
              </p>
            </div>
          </div>

          {/* Coach Nomination Form */}
          {role === "COACH" && (
            <form
              onSubmit={handleNominatePromotion}
              className="rounded-2xl border border-[#1D76D2]/35 bg-[#0D131E] p-4 space-y-3"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-[#F2B705]">
                Nominate Player for Committee Meeting Review
              </p>
              <div className="grid gap-3 sm:grid-cols-4">
                <select
                  value={promoTargetId}
                  onChange={(e) => {
                    const p = players.find((x) => x.id === e.target.value);
                    setPromoTargetId(e.target.value);
                    if (p?.group_tier === "C") setPromoToGroup("B");
                    if (p?.group_tier === "B") setPromoToGroup("A");
                  }}
                  className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                  required
                >
                  <option value="">Select Group C / B Player...</option>
                  {promotablePlayers.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.jersey_number} {p.name} (Group {p.group_tier})
                    </option>
                  ))}
                </select>
                <select
                  value={promoToGroup}
                  onChange={(e) => setPromoToGroup(e.target.value as "A" | "B")}
                  className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                >
                  <option value="B">Promote to Group B</option>
                  <option value="A">Promote to Group A</option>
                </select>
                <input
                  type="date"
                  value={promoMeetingDate}
                  onChange={(e) => setPromoMeetingDate(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#0F5CA8] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D76D2] cursor-pointer"
                >
                  Add to Review Board
                </button>
              </div>
              <input
                value={promoRemarks}
                onChange={(e) => setPromoRemarks(e.target.value)}
                placeholder="Coach performance remarks (e.g. Great pressing, 95% attendance, strong Sunday trial)"
                className="w-full rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
            </form>
          )}

          {/* Promotion Records */}
          <div className="grid gap-4 md:grid-cols-2">
            {promotions.map((pr) => (
              <div
                key={pr.id}
                className={`rounded-2xl border p-4 ${
                  pr.status === "APPROVED"
                    ? "border-[#F2B705]/45 bg-gradient-to-br from-[#17130A] to-[#0D131E]"
                    : "border-white/10 bg-[#0D131E]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                      pr.status === "APPROVED"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-[#F2B705]/20 text-[#F2B705]"
                    }`}
                  >
                    {pr.status === "APPROVED" ? "PROMOTED OFFICIAL" : pr.status.replace("_", " ")}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#8B98AD]">
                    Meeting: {pr.meeting_date}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-white">
                      {pr.player_name}
                    </h3>
                    <p className="text-xs text-[#8B98AD]">
                      Position: {pr.player_position} · Approved by {pr.approved_by}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#070A0F] px-3 py-1.5 font-display text-lg font-extrabold">
                    <span className="text-[#8B98AD]">GRP {pr.from_group}</span>
                    <span className="text-[#F2B705]">→</span>
                    <span className="text-[#F2B705]">GRP {pr.to_group}</span>
                  </div>
                </div>

                <p className="mt-3 rounded-xl bg-white/[0.03] p-3 text-xs text-[#CBD5E1]">
                  {pr.coach_remarks}
                </p>

                {role === "COACH" && pr.status !== "APPROVED" && (
                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      onClick={() => handlePromotionDecision(pr.id, "APPROVED")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#F2B705] px-3.5 py-1.5 text-xs font-bold text-[#070A0F] hover:bg-[#FFD147] cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve Promotion & Announce
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* PLAYER CARDS GRID */
        <>
          {/* Filter + Search Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {tab === "ACTIVE" ? (
              <div className="flex flex-wrap gap-1.5">
                {(["ALL", "A", "B", "C"] as const).map((g) => (
                  <button
                    key={g}
                    onClick={() => setGroupFilter(g)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition ${
                      groupFilter === g
                        ? "bg-[#F2B705] text-[#070A0F]"
                        : "border border-white/10 bg-[#0D131E] text-[#8B98AD] hover:text-white"
                    }`}
                  >
                    {g === "ALL"
                      ? "All Groups"
                      : g === "A"
                      ? "Group A (15–30 Elite)"
                      : g === "B"
                      ? "Group B (Developing)"
                      : "Group C (Kids/Beginners)"}
                  </button>
                ))}
              </div>
            ) : (
              <div />
            )}

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, #, position..."
                className="w-full rounded-xl border border-white/10 bg-[#0D131E] py-2 pl-9 pr-3 text-xs text-white outline-none focus:border-[#0F5CA8]"
              />
            </div>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-44 animate-pulse rounded-2xl bg-[#0D131E]" />
              ))}
            </div>
          ) : filteredPlayers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/15 bg-[#0D131E] p-10 text-center">
              <ShieldAlert className="mx-auto h-8 w-8 text-[#8B98AD]" />
              <p className="mt-2 text-sm font-bold text-white">No players in this view yet</p>
              <p className="mt-1 text-xs text-[#8B98AD]">
                Add players using the &ldquo;Add Player + Photo&rdquo; button when Coach Ubed shares the
                list.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPlayers.map((p) => (
                <motion.div
                  key={p.id}
                  layout
                  whileHover={{ y: -2 }}
                  onClick={() => setSelectedPlayer(p)}
                  className="group relative cursor-pointer overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0D131E] p-4 transition hover:border-[#1D76D2]/60"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#F2B705]/40 bg-[#080C14]">
                      {p.photo_url ? (
                        <img
                          src={p.photo_url}
                          alt={p.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="font-display text-2xl font-extrabold text-[#F2B705]">
                          #{p.jersey_number}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                            p.group_tier === "A"
                              ? "bg-[#F2B705]/20 text-[#F2B705]"
                              : p.group_tier === "B"
                              ? "bg-[#0F5CA8]/35 text-[#7CC0FF]"
                              : "bg-emerald-500/20 text-emerald-300"
                          }`}
                        >
                          GROUP {p.group_tier}
                        </span>
                        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold text-[#CBD5E1]">
                          {p.position}
                        </span>
                        {p.is_starter_placeholder === 1 && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-300">
                            Starter Slot
                          </span>
                        )}
                      </div>

                      <h3 className="mt-1 truncate font-display text-xl font-bold text-white group-hover:text-[#F2B705]">
                        {p.name}
                      </h3>
                      <p className="text-[11px] text-[#8B98AD]">
                        Age {p.age} · KUFC · Joined{" "}
                        {p.joined_year}
                      </p>
                    </div>
                  </div>

                  {p.award_title && (
                    <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-[#F2B705]/10 px-2.5 py-1 text-[11px] font-bold text-[#F2B705]">
                      <Sparkles className="h-3.5 w-3.5" /> {p.award_title}
                    </div>
                  )}

                  <div className="mt-3 grid grid-cols-4 gap-2 border-t border-white/[0.07] pt-3 text-center">
                    <div>
                      <p className="text-[9px] uppercase text-[#64748B]">MP</p>
                      <p className="font-mono-num text-xs font-bold text-white">
                        {p.matches_played}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase text-[#64748B]">Goals</p>
                      <p className="font-mono-num text-xs font-bold text-[#F2B705]">{p.goals}</p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase text-[#64748B]">Assists</p>
                      <p className="font-mono-num text-xs font-bold text-[#68B2FF]">{p.assists}</p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase text-[#64748B]">QR ID</p>
                      <p className="inline-flex items-center justify-center text-xs font-bold text-emerald-400">
                        <QrCode className="h-3.5 w-3.5" />
                      </p>
                    </div>
                  </div>

                  {role === "COACH" && p.id !== "PLR-COACH-01" && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeletePlayer(p.id);
                      }}
                      title="Remove player"
                      className="absolute right-3 top-3 rounded-lg bg-black/40 p-1.5 text-[#64748B] opacity-0 transition hover:text-red-400 group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </motion.div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Digital QR ID Card Modal */}
      <PlayerIdModal player={selectedPlayer} onClose={() => setSelectedPlayer(null)} />

      {/* Add Player Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreatePlayer}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/10 bg-[#0D131E] p-6 shadow-2xl space-y-3.5"
          >
            <h2 className="font-display text-2xl font-bold uppercase text-white">
              Add Club Player
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={newPlayer.name}
                onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
                placeholder="Full Name"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={newPlayer.age}
                  onChange={(e) => setNewPlayer({ ...newPlayer, age: e.target.value })}
                  placeholder="Age"
                  className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                  required
                />
                <input
                  type="number"
                  value={newPlayer.jersey_number}
                  onChange={(e) =>
                    setNewPlayer({ ...newPlayer, jersey_number: e.target.value })
                  }
                  placeholder="Jersey #"
                  className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
                  required
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={newPlayer.group_tier}
                onChange={(e) =>
                  setNewPlayer({ ...newPlayer, group_tier: e.target.value as GroupTier })
                }
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              >
                <option value="A">Group A (15–30 Elite)</option>
                <option value="B">Group B (Developing)</option>
                <option value="C">Group C (Kids/Beginners)</option>
              </select>
              <select
                value={newPlayer.position}
                onChange={(e) => setNewPlayer({ ...newPlayer, position: e.target.value })}
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              >
                <option value="GK">GK</option>
                <option value="DEF">DEF</option>
                <option value="MID">MID</option>
                <option value="FWD">FWD</option>
                <option value="FIXO">FIXO (Futsal)</option>
                <option value="ALA">ALA (Futsal)</option>
                <option value="PIVO">PIVO (Futsal)</option>
              </select>
              <select
                value={newPlayer.category}
                onChange={(e) =>
                  setNewPlayer({
                    ...newPlayer,
                    category: e.target.value as "PRESENT" | "OLD" | "GROWING",
                  })
                }
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              >
                <option value="PRESENT">Present Squad</option>
                <option value="GROWING">Growing Player</option>
                <option value="OLD">Old / Legend</option>
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <select
                value={newPlayer.club_code}
                onChange={(e) =>
                  setNewPlayer({
                    ...newPlayer,
                    club_code: e.target.value as "KUFC",
                  })
                }
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              >
                <option value="KUFC">KUFC</option>
              </select>
              <input
                value={newPlayer.phone}
                onChange={(e) => setNewPlayer({ ...newPlayer, phone: e.target.value })}
                placeholder="Player Phone"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
              <input
                value={newPlayer.blood_group}
                onChange={(e) => setNewPlayer({ ...newPlayer, blood_group: e.target.value })}
                placeholder="Blood Group (e.g. O+)"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
            </div>

            {/* Photo Upload */}
            <div className="rounded-xl border border-dashed border-white/15 bg-[#070A0F] p-3">
              <label className="flex cursor-pointer items-center justify-between text-xs text-[#CBD5E1]">
                <span className="inline-flex items-center gap-2">
                  <Upload className="h-4 w-4 text-[#F2B705]" />
                  {uploadingPhoto
                    ? "Uploading photo..."
                    : newPlayer.photo_url
                    ? "Photo attached!"
                    : "Upload Player Photo (Optional)"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePhotoUpload(f);
                  }}
                />
                <span className="rounded bg-white/10 px-2 py-0.5 text-[10px]">Choose File</span>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={newPlayer.award_title}
                onChange={(e) => setNewPlayer({ ...newPlayer, award_title: e.target.value })}
                placeholder="Award Title (optional, e.g. Golden Boot)"
                className="rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-white"
              />
              <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#070A0F] px-3 py-2 text-xs text-[#CBD5E1]">
                <input
                  type="checkbox"
                  checked={newPlayer.is_best_player}
                  onChange={(e) =>
                    setNewPlayer({ ...newPlayer, is_best_player: e.target.checked })
                  }
                />
                Feature in Best Players
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-[#8B98AD] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#F2B705] px-5 py-2 text-xs font-bold text-[#070A0F] hover:bg-[#FFD147]"
              >
                Save Player
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
