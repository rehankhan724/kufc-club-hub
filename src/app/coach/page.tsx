"use client";

import React, { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Clock,
  ClipboardCheck,
  CreditCard,
  Plus,
  Pencil,
  Trash2,
  Save,
  CheckCircle2,
  Lock,
  Bell,
  Send,
  CalendarClock,
  Check,
  X,
  Banknote,
  Smartphone,
  Phone,
  UserPlus,
  Search,
  Move,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import SlingButton from "@/components/SlingButton";
import SplitText from "@/components/SplitText";
import CountUp from "@/components/CountUp";
import { triggerHaptic } from "@/lib/haptics";
import type {
  AttendanceRecord,
  FeeAndRegistration,
  GroupTier,
  Player,
  ScheduleSession,
} from "@/lib/types";

type CoachTab = "BROADCAST" | "PRACTICE" | "ATTENDANCE" | "FEES";
type AttStatus = "PRESENT" | "ABSENT";
type FeePayStatus = "PAID" | "UNPAID";
type FeePayMethod = "CASH" | "ONLINE";

const AttendanceRow = React.memo(function AttendanceRow({
  player,
  isPresent,
  onMark,
  onEdit,
  onDelete,
}: {
  player: Player;
  isPresent: boolean;
  onMark: (id: string, status: AttStatus) => void;
  onEdit: (p: Player) => void;
  onDelete: (p: Player) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-white/[0.08] bg-[#10151F] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center justify-between gap-2 sm:justify-start">
        <p className="text-sm font-bold leading-snug text-white">
          {player.name}
          {player.position && (
            <span className="ml-1.5 font-mono-num text-xs font-semibold text-[#8B98AD]">
              ({player.position})
            </span>
          )}
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`rounded-md px-2 py-0.5 font-mono-num text-[10px] font-bold ${
              player.group_tier === "A"
                ? "bg-[#F2B705]/20 text-[#F2B705]"
                : player.group_tier === "B"
                ? "border border-white/10 bg-[#161D2B] text-[#E2E8F0]"
                : "bg-emerald-500/15 text-emerald-300"
            }`}
          >
            Grade {player.group_tier}
          </span>
          <button
            type="button"
            title="Edit player"
            onClick={() => onEdit(player)}
            className="rounded-md bg-white/[0.05] p-1 text-[#8B98AD] hover:text-white cursor-pointer"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Remove player"
            onClick={() => onDelete(player)}
            className="rounded-md bg-white/[0.05] p-1 text-[#8B98AD] hover:text-red-400 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:items-center sm:gap-1.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic("tap");
            onMark(player.id, "PRESENT");
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer transition active:scale-95 sm:py-1.5 ${
            isPresent
              ? "bg-emerald-500 text-[#090C11]"
              : "border border-white/[0.08] bg-[#090C11] text-[#8E9BAE]"
          }`}
        >
          <Check className="h-3.5 w-3.5" />
          <span>Present</span>
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic("tap");
            onMark(player.id, "ABSENT");
          }}
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer transition active:scale-95 sm:py-1.5 ${
            !isPresent
              ? "bg-red-500 text-white"
              : "border border-white/[0.08] bg-[#090C11] text-[#8E9BAE]"
          }`}
        >
          <X className="h-3.5 w-3.5" />
          <span>Absent</span>
        </button>
      </div>
    </div>
  );
});

interface BroadcastView {
  id: string;
  club_status: "OPEN" | "CLOSED" | "INFO";
  title: string;
  message: string;
  session_time: string;
  notes_json: string;
  requires_reply: number;
  scheduled_at: string;
  effectiveTime: string;
  isScheduledFuture: boolean;
  comingCount: number;
  cantJoinCount: number;
  notConfirmCount: number;
  replies: Array<{
    id: string;
    user_id: string;
    user_name: string;
    player_grade?: string;
    reply: "COMING" | "CANT_JOIN" | "NOT_CONFIRM";
    updated_at: string;
  }>;
}

function toLocalDatetimeInput(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function CoachStudioPage() {
  const { role, showToast } = useApp();
  const [tab, setTab] = useState<CoachTab>("BROADCAST");

  // Data
  const [published, setPublished] = useState<BroadcastView[]>([]);
  const [scheduled, setScheduled] = useState<BroadcastView[]>([]);
  const [schedules, setSchedules] = useState<ScheduleSession[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [fees, setFees] = useState<FeeAndRegistration[]>([]);

  // Unified Broadcast & Schedule Composer
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bStatus, setBStatus] = useState<"OPEN" | "CLOSED" | "INFO">("OPEN");
  const [bTitle, setBTitle] = useState("THE CLUB IS OPEN TODAY");
  const [bTime, setBTime] = useState("4:00 PM TO 6:00 PM");
  const [bMessage, setBMessage] = useState("All players please note:");
  const [bNotes, setBNotes] = useState(
    "Water bottle\nProper Players jersey\nGoalkeeper gloves\nBe on time"
  );
  const [bRequiresReply, setBRequiresReply] = useState(true);
  const [sendMode, setSendMode] = useState<"NOW" | "SCHEDULE">("NOW");
  const [scheduleDatetime, setScheduleDatetime] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return toLocalDatetimeInput(d.toISOString());
  });

  // Practice / Match Day / Off Day Editor
  const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
  const [editingSchId, setEditingSchId] = useState<string | null>(null);
  const [schType, setSchType] = useState<"PRACTICE" | "GAME_DAY" | "OFF_DAY">("PRACTICE");
  const [schTitle, setSchTitle] = useState("Practice Session");
  const [schGroup, setSchGroup] = useState<"A" | "B" | "C" | "ALL">("ALL");
  const [schSelectedDays, setSchSelectedDays] = useState<string[]>([
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
  ]);
  const [schStart, setSchStart] = useState("04:00 PM");
  const [schEnd, setSchEnd] = useState("06:00 PM");
  const [schKit, setSchKit] = useState("Proper Players Jersey");

  // Attendance State
  const [sessionDate, setSessionDate] = useState(new Date().toISOString().slice(0, 10));
  const [sessionType, setSessionType] = useState<"PRACTICE" | "MATCH">("PRACTICE");
  const [attGroup, setAttGroup] = useState<"ALL" | GroupTier>("ALL");
  const [statusMap, setStatusMap] = useState<Record<string, AttStatus>>({});
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerPosition, setNewPlayerPosition] = useState("");
  const [newPlayerGrade, setNewPlayerGrade] = useState<GroupTier>("C");
  const [attSearch, setAttSearch] = useState("");

  // Fee Add/Edit State
  const [editingFeeId, setEditingFeeId] = useState<string | null>(null);
  const [feeName, setFeeName] = useState("");
  const [feePhone, setFeePhone] = useState("");
  const [feeMethod, setFeeMethod] = useState<FeePayMethod>("CASH");
  const [feeStatus, setFeeStatus] = useState<FeePayStatus>("PAID");
  const [feeGroup, setFeeGroup] = useState<GroupTier>("B");
  const [feeAmount, setFeeAmount] = useState("700");
  const [feeDate, setFeeDate] = useState(new Date().toISOString().slice(0, 10));
  const [feeMonth, setFeeMonth] = useState(new Date().toISOString().slice(0, 7));
  const [feeFilter, setFeeFilter] = useState<"ALL" | "PAID" | "UNPAID" | GroupTier>("ALL");

  const loadAll = useCallback(async () => {
    const [nRes, sRes, pRes, aRes, fRes] = await Promise.all([
      fetch("/api/notifications?includeScheduled=true", { cache: "no-store" }),
      fetch("/api/schedules", { cache: "no-store" }),
      fetch("/api/players", { cache: "no-store" }),
      fetch(`/api/attendance?date=${encodeURIComponent(sessionDate)}`, { cache: "no-store" }),
      fetch("/api/fees", { cache: "no-store" }),
    ]);

    if (nRes.ok) {
      const nJson = await nRes.json();
      setPublished(nJson.notifications || []);
      setScheduled(nJson.scheduled || []);
    }
    if (sRes.ok) setSchedules((await sRes.json()).schedules || []);

    let loadedPlayers: Player[] = [];
    if (pRes.ok) {
      loadedPlayers = (await pRes.json()).players || [];
      setPlayers(loadedPlayers);
    }
    if (aRes.ok) {
      const aJson = await aRes.json();
      const map: Record<string, AttStatus> = {};
      for (const p of loadedPlayers) map[p.id] = "PRESENT";
      for (const r of (aJson.records || []) as AttendanceRecord[]) {
        if (r.session_type === sessionType) {
          map[r.player_id] =
            r.status === "ABSENT" || r.status === "INJURED" ? "ABSENT" : "PRESENT";
        }
      }
      setStatusMap(map);
    }
    if (fRes.ok) setFees((await fRes.json()).records || []);
  }, [sessionDate, sessionType]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  // Keep Coach Broadcast counts & player replies live when players respond
  useEffect(() => {
    if (role !== "COACH" || tab !== "BROADCAST") return;
    const refreshNoticesOnly = async () => {
      try {
        const res = await fetch("/api/notifications?includeScheduled=true", {
          cache: "no-store",
        });
        if (res.ok) {
          const nJson = await res.json();
          setPublished(nJson.notifications || []);
          setScheduled(nJson.scheduled || []);
        }
      } catch {
        // ignore network blips
      }
    };
    const interval = setInterval(() => {
      void refreshNoticesOnly();
    }, 6000);
    const onFocus = () => {
      void refreshNoticesOnly();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [role, tab]);

  const handleMarkAttendance = useCallback((id: string, next: AttStatus) => {
    setStatusMap((prev) => (prev[id] === next ? prev : { ...prev, [id]: next }));
  }, []);

  const handleStartEditPlayer = useCallback((p: Player) => {
    setEditingPlayerId(p.id);
    setNewPlayerName(p.name);
    setNewPlayerPosition(p.position || "");
    setNewPlayerGrade(p.group_tier);
    setShowAddPlayer(true);
  }, []);

  const handleDeletePlayer = useCallback(
    async (p: Player) => {
      try {
        const res = await fetch(`/api/players/${encodeURIComponent(p.id)}`, {
          method: "DELETE",
        });
        if (res.ok) {
          showToast(`${p.name} removed`);
          setEditingPlayerId((prev) => {
            if (prev === p.id) {
              setShowAddPlayer(false);
              return null;
            }
            return prev;
          });
          loadAll();
        } else {
          showToast("Error: Could not remove player");
        }
      } catch {
        showToast("Network error: Could not remove player");
      }
    },
    [loadAll, showToast]
  );

  if (role !== "COACH") {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-[#0B1019] p-8 text-center">
        <Lock className="mx-auto h-8 w-8 text-[#F2B705]" />
        <h1 className="mt-3 font-display text-2xl font-bold uppercase text-white">
          Coach Access Only
        </h1>
        <p className="mt-1 text-xs text-[#8B98AD]">
          Sign in with Coach credentials to add, edit, or delete club records.
        </p>
      </div>
    );
  }

  // --- BROADCAST & SCHEDULE HANDLERS ---
  const submitBroadcast = async () => {
    if (!bTitle.trim()) {
      showToast("Error: Headline is required");
      return;
    }
    const notesArray = bNotes
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const scheduledIso =
      sendMode === "SCHEDULE" && scheduleDatetime
        ? new Date(scheduleDatetime).toISOString()
        : new Date().toISOString();

    const res = await fetch("/api/notifications", {
      method: editingId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editingId,
        club_status: bStatus,
        title: bTitle.trim(),
        session_time: bTime,
        message: bMessage,
        notes: notesArray,
        requires_reply: bRequiresReply,
        scheduled_at: scheduledIso,
      }),
    });

    if (res.ok) {
      showToast(
        editingId
          ? "Broadcast updated!"
          : sendMode === "SCHEDULE"
          ? "Scheduled for players!"
          : "Notification fired to all players!"
      );
      setEditingId(null);
      loadAll();
    } else {
      showToast("Error: Could not send broadcast");
    }
  };

  const handleSubmitBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitBroadcast();
  };

  const handleEditBroadcast = (b: BroadcastView) => {
    setEditingId(b.id);
    setBStatus(b.club_status || "OPEN");
    setBTitle(b.title);
    setBTime(b.session_time);
    setBMessage(b.message);
    setBRequiresReply(b.requires_reply === 1);
    if (b.isScheduledFuture && b.scheduled_at) {
      setSendMode("SCHEDULE");
      setScheduleDatetime(toLocalDatetimeInput(b.scheduled_at));
    } else {
      setSendMode("NOW");
    }
    try {
      const arr = JSON.parse(b.notes_json || "[]") as string[];
      setBNotes(arr.join("\n"));
    } catch {
      setBNotes("");
    }
  };

  const handleSendScheduledNow = async (id: string) => {
    const res = await fetch("/api/notifications", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, scheduled_at: new Date().toISOString() }),
    });
    if (res.ok) {
      showToast("Sent immediately to all players!");
      loadAll();
    }
  };

  const handleDeleteBroadcast = async (id: string) => {
    const res = await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast("Deleted");
      loadAll();
    }
  };

  // --- PRACTICE / MATCH DAY / OFF DAY HANDLERS ---
  const toggleScheduleDay = (day: string) => {
    setSchSelectedDays((prev) => {
      const exists = prev.includes(day);
      const next = exists ? prev.filter((d) => d !== day) : [...prev, day];
      return WEEK_DAYS.filter((wd) => next.includes(wd));
    });
  };

  const handleSelectScheduleType = (nextType: "PRACTICE" | "GAME_DAY" | "OFF_DAY") => {
    setSchType(nextType);
    if (!editingSchId) {
      if (nextType === "PRACTICE") {
        setSchTitle("Practice Session");
        setSchSelectedDays(["Mon", "Tue", "Wed", "Thu", "Fri"]);
        if (!schStart) setSchStart("04:00 PM");
        if (!schEnd) setSchEnd("06:00 PM");
      } else if (nextType === "GAME_DAY") {
        setSchTitle("Match Day");
        setSchSelectedDays(["Sat"]);
        if (!schStart) setSchStart("04:00 PM");
        if (!schEnd) setSchEnd("06:00 PM");
      } else {
        setSchTitle("Sunday Club Off");
        setSchSelectedDays(["Sun"]);
      }
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    const dayString = schSelectedDays.length > 0 ? schSelectedDays.join(" · ") : "Daily";
    try {
      const res = await fetch("/api/schedules", {
        method: editingSchId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingSchId,
          title:
            schTitle.trim() ||
            (schType === "GAME_DAY"
              ? "Match Day"
              : schType === "OFF_DAY"
              ? "Club Off Day"
              : "Practice Session"),
          group_tier: schGroup,
          day_of_week: dayString,
          start_time: schType === "OFF_DAY" ? "" : schStart,
          end_time: schType === "OFF_DAY" ? "" : schEnd,
          kit_color: schType === "OFF_DAY" ? "" : schKit,
          session_type: schType,
          reporting_time: schType === "OFF_DAY" ? "" : schStart,
        }),
      });
      if (res.ok) {
        showToast(editingSchId ? "Schedule updated" : "Schedule added");
        setEditingSchId(null);
        setSchType("PRACTICE");
        setSchTitle("Practice Session");
        setSchSelectedDays(["Mon", "Tue", "Wed", "Thu", "Fri"]);
        loadAll();
      } else {
        showToast("Error: Could not save schedule");
      }
    } catch {
      showToast("Network error: Schedule not saved");
    }
  };

  const handleDeleteSchedule = async (id: string) => {
    const res = await fetch(`/api/schedules?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Session deleted");
      loadAll();
    }
  };

  // --- ATTENDANCE HANDLER ---
  const activePlayers = players.filter(
    (p) =>
      p.category !== "OLD" &&
      p.id !== "PLR-COACH-01" &&
      (attGroup === "ALL" || p.group_tier === attGroup)
  );

  const handleSaveAttendance = async () => {
    if (activePlayers.length === 0) {
      showToast("No players in this grade");
      return;
    }
    const entries = activePlayers.map((p) => ({
      player_id: p.id,
      session_date: sessionDate,
      session_type: sessionType,
      group_tier: p.group_tier,
      status: statusMap[p.id] || "PRESENT",
      note: "",
    }));
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries }),
      });
      if (res.ok) {
        showToast(`Attendance saved (${entries.length} players)`);
        loadAll();
      } else {
        showToast("Error: Could not save attendance");
      }
    } catch {
      showToast("Network error: Attendance not saved");
    }
  };

  const handleQuickAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;
    try {
      if (editingPlayerId) {
        const res = await fetch(`/api/players/${encodeURIComponent(editingPlayerId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newPlayerName.trim(),
            position: newPlayerPosition.trim().toUpperCase(),
            group_tier: newPlayerGrade,
          }),
        });
        if (res.ok) {
          showToast(`${newPlayerName.trim()} updated`);
          setEditingPlayerId(null);
          setNewPlayerName("");
          setNewPlayerPosition("");
          setShowAddPlayer(false);
          loadAll();
        } else {
          showToast("Error: Could not update player");
        }
        return;
      }

      const nextNum =
        players.reduce((m, p) => Math.max(m, Number(p.jersey_number) || 0), 0) + 1;
      const res = await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newPlayerName.trim(),
          age: newPlayerGrade === "A" ? 20 : newPlayerGrade === "B" ? 15 : 11,
          jersey_number: Math.min(999, nextNum),
          position: newPlayerPosition.trim().toUpperCase(),
          group_tier: newPlayerGrade,
          category: "PRESENT",
        }),
      });
      if (res.ok) {
        const posText = newPlayerPosition.trim()
          ? ` (${newPlayerPosition.trim().toUpperCase()})`
          : "";
        showToast(`${newPlayerName.trim()}${posText} · Grade ${newPlayerGrade} added`);
        setNewPlayerName("");
        setNewPlayerPosition("");
        setShowAddPlayer(false);
        loadAll();
      } else {
        showToast("Error: Name min 2 chars required");
      }
    } catch {
      showToast("Network error: Player not saved");
    }
  };

  // --- FEE HANDLERS ---
  const resetFeeForm = () => {
    setEditingFeeId(null);
    setFeeName("");
    setFeePhone("");
    setFeeMethod("CASH");
    setFeeStatus("PAID");
    setFeeGroup("B");
    setFeeAmount("700");
    setFeeDate(new Date().toISOString().slice(0, 10));
    setFeeMonth(new Date().toISOString().slice(0, 7));
  };

  const handleGradeSelect = (g: GroupTier) => {
    setFeeGroup(g);
    if (!editingFeeId) {
      setFeeAmount(g === "A" ? "800" : g === "B" ? "700" : "600");
    }
  };

  const handleSaveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feeName.trim()) return;

    if (editingFeeId) {
      const res = await fetch("/api/fees", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingFeeId,
          applicant_name: feeName.trim(),
          phone: feePhone.trim(),
          payment_method: feeMethod,
          payment_status: feeStatus,
          preferred_group: feeGroup,
          amount: Number(feeAmount),
          fee_date: feeDate,
          fee_month: feeMonth,
        }),
      });
      if (res.ok) {
        showToast("Fee updated");
        resetFeeForm();
        loadAll();
      } else {
        showToast("Error: Could not update fee");
      }
      return;
    }

    const res = await fetch("/api/fees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicant_name: feeName.trim(),
        age: feeGroup === "A" ? 20 : feeGroup === "B" ? 15 : 11,
        phone: feePhone.trim(),
        payment_method: feeMethod,
        payment_status: feeStatus,
        preferred_group: feeGroup,
        amount: Number(feeAmount),
        fee_date: feeDate,
        fee_month: feeMonth,
        registration_status: "APPROVED",
      }),
    });
    if (res.ok) {
      showToast("Fee saved");
      resetFeeForm();
      loadAll();
    } else {
      showToast("Error: Could not save fee");
    }
  };

  const handleToggleFeeStatus = async (f: FeeAndRegistration) => {
    const nextStatus: FeePayStatus = f.payment_status === "PAID" ? "UNPAID" : "PAID";
    const res = await fetch("/api/fees", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: f.id,
        payment_status: nextStatus,
        fee_date: f.fee_date || new Date().toISOString().slice(0, 10),
      }),
    });
    if (res.ok) {
      showToast(`${f.applicant_name}: ${nextStatus}`);
      loadAll();
    }
  };

  const handleDeleteFee = async (id: string) => {
    const res = await fetch(`/api/fees?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Fee deleted");
      loadAll();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <SplitText
          text="Coach Studio"
          tag="h1"
          className="justify-start text-left font-display text-2xl font-extrabold uppercase tracking-wide text-[#F8FAFC] sm:text-3xl"
        />
      </div>

      {/* Coach Tabs (Obsidian + Platinum Active Pill) */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-white/[0.08] bg-[#10151F] p-1.5 sm:inline-grid sm:w-auto">
        {(
          [
            { id: "BROADCAST", label: "Broadcast", icon: Bell },
            { id: "PRACTICE", label: "Practice", icon: Clock },
            { id: "ATTENDANCE", label: "Attendance", icon: ClipboardCheck },
            { id: "FEES", label: "Fees", icon: CreditCard },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                triggerHaptic("tap");
                setTab(t.id);
              }}
              className={`relative inline-flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-bold outline-none focus:outline-none cursor-pointer transition-colors sm:flex-row sm:gap-1.5 sm:px-4 sm:text-xs ${
                active
                  ? "text-[#090C11]"
                  : "text-[#8E9BAE] hover:text-[#F8FAFC]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="coachActiveTab"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-[#F8FAFC] shadow-[0_4px_14px_rgba(248,250,252,0.14)]"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: UNIFIED BROADCAST & SCHEDULE */}
      {tab === "BROADCAST" && (
        <motion.div
          key="tab-broadcast"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.14, ease: "easeOut" }}
          className="grid gap-5 lg:grid-cols-12"
        >
          <form
            onSubmit={handleSubmitBroadcast}
            className="relative min-w-0 space-y-3.5 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#10151F] p-5 lg:col-span-5"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#F2B705]/70 to-transparent" />

            <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[#F8FAFC]">
              {editingId ? "Edit Broadcast" : "Compose Club Notice"}
            </h2>

            {/* 1-Tap Presets (Single 3-Col Row) */}
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("tap");
                  setBStatus("OPEN");
                  setBTitle("THE CLUB IS OPEN TODAY");
                  setBTime("4:00 PM TO 6:00 PM");
                  setBMessage("All players please note:");
                  setBNotes("Water bottle\nProper Players jersey\nGoalkeeper gloves\nBe on time");
                  setBRequiresReply(true);
                }}
                className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.08] bg-[#161D2B] px-1.5 py-1.5 text-[10px] font-bold text-[#CBD5E1] transition hover:border-[#F2B705]/45 hover:text-[#F8FAFC] cursor-pointer"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                Open 4–6 PM
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("tap");
                  setBStatus("OPEN");
                  setBTitle("TIMING CHANGED TODAY");
                  setBTime("6:15 AM TO 8:00 AM");
                  setBMessage("Updated session timing for today:");
                  setBNotes("Report 15 mins early\nWater bottle\nBlack training kit");
                  setBRequiresReply(true);
                }}
                className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.08] bg-[#161D2B] px-1.5 py-1.5 text-[10px] font-bold text-[#CBD5E1] transition hover:border-[#F2B705]/45 hover:text-[#F8FAFC] cursor-pointer"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F2B705]" />
                Time Changed
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("tap");
                  setBStatus("CLOSED");
                  setBTitle("THE CLUB IS CLOSED TODAY");
                  setBTime("");
                  setBMessage("Rest / weather break today. Next update will be sent soon.");
                  setBNotes("Light stretching at home");
                  setBRequiresReply(false);
                }}
                className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-white/[0.08] bg-[#161D2B] px-1.5 py-1.5 text-[10px] font-bold text-[#CBD5E1] transition hover:border-[#F2B705]/45 hover:text-[#F8FAFC] cursor-pointer"
              >
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                Club Closed
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(["OPEN", "CLOSED", "INFO"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setBStatus(st)}
                  className={`rounded-xl border py-2 text-[11px] font-bold tracking-wide transition cursor-pointer ${
                    bStatus === st
                      ? st === "OPEN"
                        ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-300"
                        : st === "CLOSED"
                        ? "border-red-400/60 bg-red-500/15 text-red-300"
                        : "border-[#F2B705]/60 bg-[#F2B705]/15 text-[#F2B705]"
                      : "border-white/[0.08] bg-[#090C11] text-[#8E9BAE] hover:text-white"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#8E9BAE]">
                  Headline
                </label>
                <input
                  value={bTitle}
                  onChange={(e) => setBTitle(e.target.value)}
                  placeholder="Headline (Coach custom message)"
                  className="w-full rounded-xl border border-white/[0.08] bg-[#090C11] px-3 py-2 text-xs font-semibold text-[#F8FAFC] placeholder:text-[#64748B] outline-none transition focus:border-[#F2B705]/60"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#8E9BAE]">
                  Session Time
                </label>
                <input
                  value={bTime}
                  onChange={(e) => setBTime(e.target.value)}
                  placeholder="Optional (e.g. 4:00 PM TO 6:00 PM)"
                  className="w-full rounded-xl border border-white/[0.08] bg-[#090C11] px-3 py-2 font-mono-num text-xs text-[#F2B705] placeholder:text-[#64748B] outline-none transition focus:border-[#F2B705]/60"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#8E9BAE]">
                  Message
                </label>
                <input
                  value={bMessage}
                  onChange={(e) => setBMessage(e.target.value)}
                  placeholder="Short note for players..."
                  className="w-full rounded-xl border border-white/[0.08] bg-[#090C11] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B] outline-none transition focus:border-[#F2B705]/60"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#8E9BAE]">
                  Kit / Checklist
                </label>
                <textarea
                  value={bNotes}
                  onChange={(e) => setBNotes(e.target.value)}
                  rows={4}
                  placeholder="Checklist items (one per line, optional)"
                  className="w-full resize-none rounded-xl border border-white/[0.08] bg-[#090C11] px-3 py-2 text-xs leading-relaxed text-[#F8FAFC] placeholder:text-[#64748B] outline-none transition focus:border-[#F2B705]/60"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBRequiresReply((v) => !v)}
              className="flex w-full items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#090C11] px-3 py-2.5 text-left text-xs text-[#CBD5E1] transition hover:border-white/15 cursor-pointer"
            >
              <span
                className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                  bRequiresReply
                    ? "border-[#F2B705] bg-[#F2B705] text-[#090C11]"
                    : "border-white/20 bg-[#161D2B] text-transparent"
                }`}
              >
                <Check className="h-3 w-3 stroke-[3]" />
              </span>
              <span>Ask players to reply (RSVP)</span>
            </button>

            {/* Send Now vs Schedule Exact Time */}
            <div className="space-y-2 rounded-xl border border-white/[0.08] bg-[#090C11] p-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSendMode("NOW")}
                  className={`rounded-lg py-1.5 text-xs font-bold transition cursor-pointer ${
                    sendMode === "NOW"
                      ? "border border-[#F2B705]/45 bg-[#161D2B] text-[#F2B705]"
                      : "text-[#8E9BAE] hover:text-white"
                  }`}
                >
                  Send Now
                </button>
                <button
                  type="button"
                  onClick={() => setSendMode("SCHEDULE")}
                  className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-bold transition cursor-pointer ${
                    sendMode === "SCHEDULE"
                      ? "border border-[#F2B705]/45 bg-[#161D2B] text-[#F2B705]"
                      : "text-[#8E9BAE] hover:text-white"
                  }`}
                >
                  <CalendarClock className="h-3.5 w-3.5" /> Schedule Time
                </button>
              </div>
              {sendMode === "SCHEDULE" && (
                <input
                  type="datetime-local"
                  value={scheduleDatetime}
                  onChange={(e) => setScheduleDatetime(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#161D2B] px-3 py-2 font-mono-num text-xs text-white outline-none focus:border-[#F2B705]/60"
                  required
                />
              )}
            </div>

            <div className="relative flex items-center justify-between gap-3 overflow-visible rounded-2xl border border-[#F2B705]/30 bg-[#090C11] px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold text-[#F8FAFC]">
                  {editingId
                    ? "Save Changes"
                    : sendMode === "SCHEDULE"
                    ? "Schedule Broadcast"
                    : "Send to Players"}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono-num text-[10px] font-bold">
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[#E2E8F0]">TAP</span>
                  <span className="text-[#8E9BAE]">or</span>
                  <span className="inline-flex items-center gap-1 rounded border border-[#F2B705]/30 bg-[#F2B705]/10 px-1.5 py-0.5 text-[#F2B705]">
                    <Move className="h-3 w-3 animate-pulse" /> SLIDE ANYWHERE
                  </span>
                </div>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="mt-1 text-[11px] font-semibold text-[#8B98AD] hover:text-white cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <SlingButton
                onSend={() => void submitBroadcast()}
                padColor="#F2B705"
                iconColor="#090C11"
                accentColor="#F2B705"
                wellColor="#161D2B"
                bandColor="#475569"
                size={52}
                strokeWidth={3}
                armAt={36}
                maxPull={110}
                launchSpeed={2400}
                recoil={0.22}
                flight={110}
                particles={14}
                spread={65}
                axis="any"
                tapSends
                ariaLabel={
                  editingId
                    ? "Save Changes"
                    : sendMode === "SCHEDULE"
                    ? "Schedule Broadcast"
                    : "Send to Players"
                }
              >
                <Send className="h-4.5 w-4.5" />
              </SlingButton>
            </div>
          </form>

          {/* Right Column: Scheduled Queue + Published Broadcasts & Replies */}
          <div className="min-w-0 space-y-4 lg:col-span-7">
            {scheduled.length > 0 && (
              <div className="space-y-2.5 rounded-2xl border border-[#F2B705]/35 bg-[#131007] p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F2B705]">
                  <CalendarClock className="h-4 w-4" /> Scheduled Queue ({scheduled.length})
                </p>
                {scheduled.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#090C11] p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{s.title}</p>
                      <p className="font-mono-num text-[10px] text-[#F2B705]">
                        Scheduled: {new Date(s.scheduled_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleSendScheduledNow(s.id)}
                        className="rounded-lg bg-[#F2B705] px-2.5 py-1 text-[10px] font-extrabold text-[#090C11] hover:bg-[#FFD147] cursor-pointer"
                      >
                        Send Now
                      </button>
                      <button
                        onClick={() => handleEditBroadcast(s)}
                        className="rounded-lg bg-white/[0.06] p-1.5 text-[#CBD5E1] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteBroadcast(s.id)}
                        className="rounded-lg bg-white/[0.06] p-1.5 text-[#8B98AD] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <h2 className="font-display text-xl font-bold uppercase text-white">
              Sent Broadcasts & Player Replies
            </h2>

            {published.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/[0.1] bg-[#10151F] p-5 text-center text-xs text-[#8E9BAE]">
                No broadcasts sent yet. Compose a notice to message players.
              </div>
            )}

            {published.map((n, idx) => (
              <motion.div
                key={n.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.24), ease: "easeOut" }}
                className="rounded-2xl border border-white/[0.08] bg-[#10151F] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 font-mono-num text-[9px] font-bold ${
                          n.club_status === "OPEN"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : n.club_status === "CLOSED"
                            ? "bg-red-500/20 text-red-300"
                            : "bg-[#F2B705]/15 text-[#F2B705]"
                        }`}
                      >
                        {n.club_status}
                      </span>
                      <span className="font-mono-num text-[10px] text-[#64748B]">
                        {new Date(n.effectiveTime).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-white">{n.title}</h3>
                    {n.session_time && (
                      <p className="font-mono-num text-xs text-[#F2B705]">{n.session_time}</p>
                    )}
                    {n.message && <p className="mt-1 text-xs text-[#94A3B8]">{n.message}</p>}
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      onClick={() => handleEditBroadcast(n)}
                      className="rounded-lg bg-white/[0.06] p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteBroadcast(n.id)}
                      className="rounded-lg bg-white/[0.06] p-1.5 text-[#8B98AD] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {n.requires_reply === 1 && (
                  <>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-1.5 text-emerald-300">
                        I&apos;m Coming: <CountUp to={n.comingCount} duration={0.4} />
                      </div>
                      <div className="rounded-xl border border-red-500/30 bg-red-500/10 py-1.5 text-red-300">
                        Can&apos;t Join: <CountUp to={n.cantJoinCount} duration={0.4} />
                      </div>
                      <div className="rounded-xl border border-[#F2B705]/30 bg-[#F2B705]/10 py-1.5 text-[#F2B705]">
                        Not Confirm: <CountUp to={n.notConfirmCount} duration={0.4} />
                      </div>
                    </div>

                    {n.replies.length > 0 ? (
                      <div className="mt-3 space-y-1.5 border-t border-white/[0.06] pt-2.5">
                        <p className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#8E9BAE]">
                          Responses ({n.replies.length})
                        </p>
                        {n.replies.map((r) => {
                          const replyLabel =
                            r.reply === "COMING"
                              ? "I'm Coming"
                              : r.reply === "CANT_JOIN"
                              ? "Can't Join"
                              : "Not Confirm";
                          const badgeCls =
                            r.reply === "COMING"
                              ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                              : r.reply === "CANT_JOIN"
                              ? "border-red-500/30 bg-red-500/15 text-red-300"
                              : "border-[#F2B705]/30 bg-[#F2B705]/15 text-[#F2B705]";
                          const timeStr = r.updated_at
                            ? new Date(r.updated_at).toLocaleString([], {
                                day: "2-digit",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "";

                          return (
                            <div
                              key={r.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#090C11] px-3 py-2"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="truncate text-xs font-bold text-white">
                                    {r.user_name}
                                  </span>
                                  {r.player_grade && (
                                    <span className="rounded border border-white/10 bg-[#161D2B] px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-[#F2B705]">
                                      Grade {r.player_grade}
                                    </span>
                                  )}
                                </div>
                                {timeStr && (
                                  <p className="mt-0.5 font-mono-num text-[10px] text-[#64748B]">
                                    Submitted: {timeStr}
                                  </p>
                                )}
                              </div>
                              <span
                                className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}
                              >
                                {replyLabel}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-2.5 border-t border-white/[0.06] pt-2 text-[11px] text-[#64748B]">
                        Waiting for player replies...
                      </p>
                    )}
                  </>
                )}
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* TAB 2: PRACTICE · MATCH DAY · OFF DAY */}
      {tab === "PRACTICE" && (() => {
        const modeTheme =
          schType === "OFF_DAY"
            ? {
                hairline: "via-rose-400/75",
                pill: "border-rose-400/50 bg-rose-500/20",
                pillText: "text-rose-200",
                dayActive:
                  "border-rose-400 bg-rose-500 text-white shadow-[0_2px_10px_rgba(244,63,94,0.25)]",
                gradeActive: "border border-rose-400/50 bg-rose-500/20 text-rose-200",
                inputFocus: "focus:border-rose-400/50",
                cta: "bg-rose-500 text-white hover:bg-rose-400 shadow-[0_6px_20px_rgba(244,63,94,0.22)]",
              }
            : schType === "GAME_DAY"
            ? {
                hairline: "via-white/50",
                pill: "border-white/35 bg-white/15",
                pillText: "text-white",
                dayActive:
                  "border-white bg-[#F8FAFC] text-[#090C11] shadow-[0_2px_10px_rgba(248,250,252,0.18)]",
                gradeActive: "border border-white/35 bg-white/15 text-white",
                inputFocus: "focus:border-white/40",
                cta: "bg-[#F8FAFC] text-[#090C11] hover:bg-white shadow-[0_6px_20px_rgba(248,250,252,0.16)]",
              }
            : {
                hairline: "via-emerald-400/75",
                pill: "border-emerald-400/50 bg-emerald-500/20",
                pillText: "text-emerald-200",
                dayActive:
                  "border-emerald-400 bg-emerald-400 text-[#090C11] shadow-[0_2px_10px_rgba(52,211,153,0.22)]",
                gradeActive: "border border-emerald-400/50 bg-emerald-500/20 text-emerald-200",
                inputFocus: "focus:border-emerald-400/50",
                cta: "bg-emerald-400 text-[#090C11] hover:bg-emerald-300 shadow-[0_6px_20px_rgba(52,211,153,0.2)]",
              };

        return (
        <motion.div
          key="tab-practice"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="grid gap-5 lg:grid-cols-12"
        >
          <form
            onSubmit={handleSaveSchedule}
            className="relative min-w-0 space-y-3.5 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#10151F] p-5 lg:col-span-5"
          >
            <div
              className={`pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent ${modeTheme.hairline} to-transparent transition-colors duration-200`}
            />
            {editingSchId && (
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-[#F8FAFC]">
                Edit Timing / Off Day
              </h2>
            )}

            {/* Session Type Segmented Dock */}
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-[#090C11] p-1">
              {(
                [
                  { id: "PRACTICE", label: "Practice", dot: "bg-emerald-400" },
                  { id: "GAME_DAY", label: "Match Day", dot: "bg-white" },
                  { id: "OFF_DAY", label: "Off Day", dot: "bg-rose-400" },
                ] as const
              ).map((item) => {
                const selected = schType === item.id;
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      triggerHaptic("tap");
                      handleSelectScheduleType(item.id);
                    }}
                    className={`relative inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-[11px] font-bold outline-none focus:outline-none cursor-pointer transition-colors ${
                      selected
                        ? modeTheme.pillText
                        : "text-[#7C8BA1] hover:text-[#CBD5E1]"
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="schTypePill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className={`absolute inset-0 rounded-lg border shadow-sm ${modeTheme.pill}`}
                      />
                    )}
                    <span className={`relative z-10 h-1.5 w-1.5 rounded-full ${item.dot}`} />
                    <span className="relative z-10">{item.label}</span>
                  </motion.button>
                );
              })}
            </div>

            <input
              value={schTitle}
              onChange={(e) => setSchTitle(e.target.value)}
              placeholder="Title (e.g. Evening Practice / Sunday Off)"
              className={`w-full rounded-xl border border-white/[0.08] bg-[#090C11] px-3 py-2 text-xs font-medium text-[#F8FAFC] placeholder:text-[#64748B] outline-none transition ${modeTheme.inputFocus}`}
              required
            />

            {/* Days Tap Chips: Mon..Sun */}
            <div>
              <label className="mb-1.5 block font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#8E9BAE]">
                Select Days
              </label>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEK_DAYS.map((day) => {
                  const selected = schSelectedDays.includes(day);
                  return (
                    <motion.button
                      key={day}
                      type="button"
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        triggerHaptic("tap");
                        toggleScheduleDay(day);
                      }}
                      className={`rounded-lg border py-2 font-mono-num text-[10px] font-bold outline-none focus:outline-none cursor-pointer transition ${
                        selected
                          ? modeTheme.dayActive
                          : "border-white/[0.07] bg-[#090C11] text-[#64748B] hover:border-white/20 hover:text-[#CBD5E1]"
                      }`}
                    >
                      {day}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Grade Selector Segmented Pill */}
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/[0.08] bg-[#090C11] p-1">
              {(["ALL", "A", "B", "C"] as const).map((g) => {
                const selected = schGroup === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      triggerHaptic("tap");
                      setSchGroup(g);
                    }}
                    className={`rounded-lg py-1.5 text-[11px] font-bold outline-none focus:outline-none cursor-pointer transition ${
                      selected
                        ? modeTheme.gradeActive
                        : "text-[#7C8BA1] hover:text-[#CBD5E1]"
                    }`}
                  >
                    {g === "ALL" ? "All" : `Grade ${g}`}
                  </button>
                );
              })}
            </div>

            {schType !== "OFF_DAY" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={schStart}
                    onChange={(e) => setSchStart(e.target.value)}
                    placeholder="Start (04:00 PM)"
                    className={`rounded-xl border border-white/[0.08] bg-[#090C11] px-3 py-2 font-mono-num text-xs text-[#F8FAFC] placeholder:text-[#64748B] outline-none transition ${modeTheme.inputFocus}`}
                  />
                  <input
                    value={schEnd}
                    onChange={(e) => setSchEnd(e.target.value)}
                    placeholder="End (06:00 PM)"
                    className={`rounded-xl border border-white/[0.08] bg-[#090C11] px-3 py-2 font-mono-num text-xs text-[#F8FAFC] placeholder:text-[#64748B] outline-none transition ${modeTheme.inputFocus}`}
                  />
                </div>
                <input
                  value={schKit}
                  onChange={(e) => setSchKit(e.target.value)}
                  placeholder="Kit (e.g. Black / White Jersey)"
                  className={`w-full rounded-xl border border-white/[0.08] bg-[#090C11] px-3 py-2 text-xs text-[#F8FAFC] placeholder:text-[#64748B] outline-none transition ${modeTheme.inputFocus}`}
                />
              </>
            )}

            <div className="flex justify-end gap-2">
              {editingSchId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSchId(null);
                    setSchType("PRACTICE");
                    setSchTitle("Practice Session");
                    setSchSelectedDays(["Mon", "Tue", "Wed", "Thu", "Fri"]);
                  }}
                  className="px-3 py-2 text-xs text-[#8E9BAE] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold outline-none focus:outline-none transition cursor-pointer ${modeTheme.cta}`}
              >
                <Plus className="h-3.5 w-3.5" />
                {editingSchId ? "Update Schedule" : "Save Schedule"}
              </motion.button>
            </div>
          </form>

          <div className="min-w-0 space-y-2.5 lg:col-span-7">
            {schedules.length === 0 && (
              <div className="rounded-2xl border border-dashed border-white/10 bg-[#10151F] p-5 text-center text-xs text-[#8E9BAE]">
                No practice / match / off day schedule added yet.
              </div>
            )}
            {schedules.map((s, idx) => {
              const badge =
                s.session_type === "GAME_DAY"
                  ? { label: "MATCH DAY", cls: "border border-white/20 bg-white/10 text-[#F8FAFC]" }
                  : s.session_type === "OFF_DAY"
                  ? { label: "OFF DAY", cls: "border border-rose-500/25 bg-rose-500/15 text-rose-300" }
                  : { label: "PRACTICE", cls: "border border-emerald-500/25 bg-emerald-500/15 text-emerald-300" };

              return (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.24), ease: "easeOut" }}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#10151F] p-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="rounded bg-white/[0.06] px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#CBD5E1]">
                        {s.group_tier === "ALL" ? "ALL GRADES" : `GRADE ${s.group_tier}`}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-white">{s.title}</h3>
                    <p className="mt-0.5 font-mono-num text-xs text-[#CBD5E1]">
                      {s.day_of_week}
                      {s.session_type !== "OFF_DAY" && s.start_time
                        ? ` · ${s.start_time}${s.end_time ? ` – ${s.end_time}` : ""}`
                        : " · Club Off"}
                    </p>
                    {s.session_type !== "OFF_DAY" && s.kit_color && (
                      <p className="mt-0.5 text-[11px] text-[#8B98AD]">{s.kit_color}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSchId(s.id);
                        setSchType(
                          s.session_type === "GAME_DAY"
                            ? "GAME_DAY"
                            : s.session_type === "OFF_DAY"
                            ? "OFF_DAY"
                            : "PRACTICE"
                        );
                        setSchTitle(s.title);
                        setSchGroup(s.group_tier);
                        const parsed = WEEK_DAYS.filter((wd) =>
                          (s.day_of_week || "").toLowerCase().includes(wd.toLowerCase())
                        );
                        setSchSelectedDays(parsed.length > 0 ? [...parsed] : []);
                        setSchStart(s.start_time || "04:00 PM");
                        setSchEnd(s.end_time || "06:00 PM");
                        setSchKit(s.kit_color || "");
                      }}
                      className="rounded-lg bg-white/[0.06] p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSchedule(s.id)}
                      className="rounded-lg bg-white/[0.06] p-1.5 text-[#8B98AD] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
        );
      })()}

      {/* TAB 3: SIMPLE ATTENDANCE (NAME + GRADE A/B/C + PRESENT/ABSENT TICK) */}
      {tab === "ATTENDANCE" && (() => {
        const allActive = players.filter(
          (p) => p.category !== "OLD" && p.id !== "PLR-COACH-01"
        );
        const searchLower = attSearch.trim().toLowerCase();
        const visiblePlayers = activePlayers.filter(
          (p) =>
            !searchLower ||
            p.name.toLowerCase().includes(searchLower) ||
            (p.position || "").toLowerCase().includes(searchLower)
        );
        const countByGrade = {
          ALL: allActive.length,
          A: allActive.filter((p) => p.group_tier === "A").length,
          B: allActive.filter((p) => p.group_tier === "B").length,
          C: allActive.filter((p) => p.group_tier === "C").length,
        };
        const presentTotal = visiblePlayers.filter(
          (p) => (statusMap[p.id] || "PRESENT") === "PRESENT"
        ).length;
        const absentTotal = visiblePlayers.length - presentTotal;

        const markAll = (status: AttStatus) => {
          const next: Record<string, AttStatus> = { ...statusMap };
          for (const p of visiblePlayers) next[p.id] = status;
          setStatusMap(next);
        };

        return (
          <motion.div
            key="tab-attendance"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="space-y-3"
          >
            {/* Compact Filter + Save Bar */}
            <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-[#10151F] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="date"
                    value={sessionDate}
                    onChange={(e) => setSessionDate(e.target.value)}
                    className="rounded-xl border border-white/10 bg-[#090C11] px-2.5 py-1.5 font-mono-num text-xs text-white"
                  />
                  <select
                    value={sessionType}
                    onChange={(e) => setSessionType(e.target.value as "PRACTICE" | "MATCH")}
                    className="rounded-xl border border-white/10 bg-[#090C11] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="PRACTICE">Practice</option>
                    <option value="MATCH">Match</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("tap");
                      setEditingPlayerId(null);
                      setNewPlayerName("");
                      setNewPlayerPosition("");
                      setNewPlayerGrade(attGroup === "ALL" ? "C" : attGroup);
                      setShowAddPlayer(!showAddPlayer);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#F2B705]/40 bg-[#161D2B] px-3 py-1.5 text-[11px] font-bold text-[#F2B705] hover:border-[#F2B705] cursor-pointer"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Add Player
                  </button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={handleSaveAttendance}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#F2B705] px-3.5 py-1.5 text-xs font-extrabold text-[#090C11] hover:bg-[#FFD147] cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" /> Save
                  </motion.button>
                </div>
              </div>

              {/* Grade Filter Pills + Quick Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["ALL", "A", "B", "C"] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        triggerHaptic("tap");
                        setAttGroup(g);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                        attGroup === g
                          ? "bg-[#F2B705] text-[#090C11]"
                          : "border border-white/[0.08] bg-[#090C11] text-[#8E9BAE] hover:text-white"
                      }`}
                    >
                      {g === "ALL" ? `All (${countByGrade.ALL})` : `Grade ${g} (${countByGrade[g]})`}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 font-mono-num text-[11px]">
                  <button
                    type="button"
                    onClick={() => markAll("PRESENT")}
                    className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-300 cursor-pointer"
                  >
                    All Present
                  </button>
                  <span className="font-bold text-emerald-400">
                    ✓ <CountUp to={presentTotal} duration={0.45} />
                  </span>
                  <span className="font-bold text-red-400">
                    ✕ <CountUp to={absentTotal} duration={0.45} />
                  </span>
                </div>
              </div>

              {/* Quick Search */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  value={attSearch}
                  onChange={(e) => setAttSearch(e.target.value)}
                  placeholder="Search player name or position..."
                  className="w-full rounded-xl border border-white/10 bg-[#090C11] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-[#64748B]"
                />
              </div>

              {/* Quick Add / Edit Player (Name + Optional Position + Grade A/B/C) */}
              {showAddPlayer && (
                <form
                  onSubmit={handleQuickAddPlayer}
                  className="space-y-2 rounded-xl border border-[#F2B705]/30 bg-[#090C11] p-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#F2B705]">
                      {editingPlayerId ? "Edit Player" : "Add New Player"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddPlayer(false);
                        setEditingPlayerId(null);
                      }}
                      className="text-[11px] text-[#8E9BAE] hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-3">
                    <input
                      value={newPlayerName}
                      onChange={(e) => setNewPlayerName(e.target.value)}
                      placeholder="Player Name (e.g. Rehan)"
                      className="w-full rounded-xl border border-white/15 bg-[#10151F] px-3 py-2 text-xs text-white outline-none focus:border-[#F2B705]/60 sm:col-span-2"
                      required
                    />
                    <input
                      value={newPlayerPosition}
                      onChange={(e) => setNewPlayerPosition(e.target.value)}
                      placeholder="Position (optional: GK, CB...)"
                      className="w-full rounded-xl border border-white/15 bg-[#10151F] px-3 py-2 font-mono-num text-xs uppercase text-white outline-none focus:border-[#F2B705]/60"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["A", "B", "C"] as const).map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setNewPlayerGrade(g)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                            newPlayerGrade === g
                              ? "border-[#F2B705] bg-[#F2B705]/20 text-[#F2B705]"
                              : "border-white/10 bg-[#10151F] text-[#8E9BAE]"
                          }`}
                        >
                          Grade {g}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="rounded-xl bg-[#F2B705] px-3.5 py-1.5 text-xs font-extrabold text-[#090C11] hover:bg-[#FFD147] cursor-pointer"
                    >
                      {editingPlayerId ? "Update Player" : "Save Player"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Clean Player Roll-Call List (Memoized zero-lag rows for 90+ players) */}
            <div className="space-y-2">
              {visiblePlayers.map((p) => (
                <AttendanceRow
                  key={p.id}
                  player={p}
                  isPresent={(statusMap[p.id] || "PRESENT") === "PRESENT"}
                  onMark={handleMarkAttendance}
                  onEdit={handleStartEditPlayer}
                  onDelete={handleDeletePlayer}
                />
              ))}

              {visiblePlayers.length === 0 && (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#10151F] p-6 text-center">
                  <p className="text-sm font-bold text-white">No Matching Players</p>
                  <p className="mt-1 text-xs text-[#8E9BAE]">
                    Tap <span className="font-bold text-[#F2B705]">+ Add Player</span> above to add more players anytime.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        );
      })()}

      {/* TAB 4: FEES (NAME, PHONE, CASH/ONLINE, PAID/UNPAID, GRADE A-B-C, AMOUNT, DATE, MONTH) */}
      {tab === "FEES" && (() => {
        const cashTotal = fees
          .filter((f) => f.payment_status === "PAID" && (f.payment_method || "CASH") === "CASH")
          .reduce((sum, f) => sum + Number(f.amount || 0), 0);
        const onlineTotal = fees
          .filter((f) => f.payment_status === "PAID" && f.payment_method === "ONLINE")
          .reduce((sum, f) => sum + Number(f.amount || 0), 0);
        const unpaidCount = fees.filter((f) => f.payment_status !== "PAID").length;

        const filteredFees = fees.filter((f) => {
          if (feeFilter === "ALL") return true;
          if (feeFilter === "PAID") return f.payment_status === "PAID";
          if (feeFilter === "UNPAID") return f.payment_status !== "PAID";
          return f.preferred_group === feeFilter;
        });

        return (
          <motion.div
            key="tab-fees"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="grid gap-5 lg:grid-cols-12"
          >
            {/* Compact 8-Field Fee Form */}
            <form
              onSubmit={handleSaveFee}
              className="relative min-w-0 space-y-3 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#10151F] p-5 lg:col-span-5"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#F2B705]/70 to-transparent" />
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold uppercase tracking-wide text-[#F8FAFC]">
                  {editingFeeId ? "Edit Fee" : "Add Fee"}
                </h2>
                {editingFeeId && (
                  <button
                    type="button"
                    onClick={resetFeeForm}
                    className="text-xs font-semibold text-[#8B98AD] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <datalist id="fee-player-suggestions">
                {players.map((p) => (
                  <option key={p.id} value={p.name} />
                ))}
              </datalist>

              {/* 1. Player Name + 2. Phone Number */}
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  list="fee-player-suggestions"
                  value={feeName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFeeName(val);
                    const matched = players.find(
                      (p) => p.name.toLowerCase() === val.trim().toLowerCase()
                    );
                    if (matched) {
                      if (matched.phone && !feePhone) setFeePhone(matched.phone);
                      handleGradeSelect(matched.group_tier);
                    }
                  }}
                  placeholder="Player Name"
                  className="w-full rounded-xl border border-white/10 bg-[#090C11] px-3 py-2 text-xs text-white"
                  required
                />
                <input
                  type="tel"
                  value={feePhone}
                  onChange={(e) => setFeePhone(e.target.value)}
                  placeholder="Phone Number"
                  className="w-full rounded-xl border border-white/10 bg-[#090C11] px-3 py-2 font-mono-num text-xs text-white"
                />
              </div>

              {/* 3. Grade A / B / C */}
              <div className="grid grid-cols-3 gap-1.5">
                {(["A", "B", "C"] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleGradeSelect(g)}
                    className={`rounded-xl border py-1.5 text-xs font-bold cursor-pointer transition ${
                      feeGroup === g
                        ? "border-[#F2B705] bg-[#F2B705]/20 text-[#F2B705]"
                        : "border-white/10 bg-[#090C11] text-[#8B98AD]"
                    }`}
                  >
                    Grade {g}
                  </button>
                ))}
              </div>

              {/* 4. Cash / Online & 5. Paid / Unpaid */}
              <div className="grid grid-cols-2 gap-2">
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-[#090C11] p-1">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => {
                      triggerHaptic("tap");
                      setFeeMethod("CASH");
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${
                      feeMethod === "CASH"
                        ? "border border-[#F2B705]/45 bg-[#161D2B] text-[#F2B705]"
                        : "text-[#8E9BAE] hover:text-white"
                    }`}
                  >
                    <Banknote className="h-3.5 w-3.5" /> Cash
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => {
                      triggerHaptic("tap");
                      setFeeMethod("ONLINE");
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${
                      feeMethod === "ONLINE"
                        ? "border border-[#F2B705]/45 bg-[#161D2B] text-[#F2B705]"
                        : "text-[#8E9BAE] hover:text-white"
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" /> Online
                  </motion.button>
                </div>

                <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#090C11] p-1">
                  <button
                    type="button"
                    onClick={() => setFeeStatus("PAID")}
                    className={`rounded-lg py-1.5 text-[11px] font-bold cursor-pointer ${
                      feeStatus === "PAID"
                        ? "bg-emerald-500 text-[#090C11]"
                        : "text-[#8B98AD]"
                    }`}
                  >
                    Paid
                  </button>
                  <button
                    type="button"
                    onClick={() => setFeeStatus("UNPAID")}
                    className={`rounded-lg py-1.5 text-[11px] font-bold cursor-pointer ${
                      feeStatus === "UNPAID"
                        ? "bg-red-500 text-white"
                        : "text-[#8B98AD]"
                    }`}
                  >
                    Unpaid
                  </button>
                </div>
              </div>

              {/* 6. Fee Amount · 7. Date · 8. Month */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] text-[#8B98AD]">Amount (₹)</label>
                  <input
                    type="number"
                    value={feeAmount}
                    onChange={(e) => setFeeAmount(e.target.value)}
                    placeholder="₹"
                    className="w-full rounded-xl border border-white/10 bg-[#090C11] px-2.5 py-2 font-mono-num text-xs text-white"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-[#8B98AD]">Date</label>
                  <input
                    type="date"
                    value={feeDate}
                    onChange={(e) => setFeeDate(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#090C11] px-2 py-2 font-mono-num text-[11px] text-white"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-[#8B98AD]">Month</label>
                  <input
                    type="month"
                    value={feeMonth}
                    onChange={(e) => setFeeMonth(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-[#090C11] px-2 py-2 font-mono-num text-[11px] text-white"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#F2B705] py-2.5 text-xs font-bold text-[#090C11] hover:bg-[#FFD147] cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {editingFeeId ? "Update Fee" : "Save Fee"}
              </button>
            </form>

            {/* Right: Summary + Filters + Clean Fee Cards */}
            <div className="min-w-0 space-y-3 lg:col-span-7">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-white/[0.08] bg-[#10151F] p-3">
                  <p className="text-[10px] text-[#8E9BAE]">Cash Paid</p>
                  <p className="font-display text-xl font-extrabold text-emerald-400">
                    <CountUp to={cashTotal} prefix="₹" separator="," duration={0.7} />
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#10151F] p-3">
                  <p className="text-[10px] text-[#8E9BAE]">Online Paid</p>
                  <p className="font-display text-xl font-extrabold text-[#F2B705]">
                    <CountUp to={onlineTotal} prefix="₹" separator="," duration={0.7} />
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#10151F] p-3">
                  <p className="text-[10px] text-[#8E9BAE]">Unpaid</p>
                  <p className="font-display text-xl font-extrabold text-red-400">
                    <CountUp to={unpaidCount} duration={0.6} />
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(["ALL", "PAID", "UNPAID", "A", "B", "C"] as const).map((flt) => (
                  <button
                    key={flt}
                    type="button"
                    onClick={() => {
                      triggerHaptic("tap");
                      setFeeFilter(flt);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      feeFilter === flt
                        ? "bg-[#F2B705] text-[#090C11]"
                        : "border border-white/[0.08] bg-[#10151F] text-[#8E9BAE] hover:text-white"
                    }`}
                  >
                    {flt === "A" || flt === "B" || flt === "C" ? `Grade ${flt}` : flt}
                  </button>
                ))}
              </div>

              <div className="space-y-2">
                {filteredFees.map((f, idx) => {
                  const isPaid = f.payment_status === "PAID";
                  const method = f.payment_method || "CASH";
                  const displayDate = f.fee_date || (f.paid_at ? f.paid_at.slice(0, 10) : f.created_at.slice(0, 10));

                  return (
                    <motion.div
                      key={f.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.24), ease: "easeOut" }}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#10151F] px-3.5 py-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold leading-snug text-white">
                            {f.applicant_name}
                          </span>
                          <span className="rounded border border-white/10 bg-[#161D2B] px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#F2B705]">
                            Grade {f.preferred_group}
                          </span>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-bold text-[#CBD5E1]">
                            {method === "ONLINE" ? "Online" : "Cash"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num text-[11px] text-[#8B98AD]">
                          <span className="font-bold text-[#F2B705]">₹{f.amount}</span>
                          <span>{f.fee_month}</span>
                          {displayDate && <span>{displayDate}</span>}
                          {f.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-2.5 w-2.5" /> {f.phone}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleFeeStatus(f)}
                          title="Tap to switch Paid / Unpaid"
                          className={`rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer ${
                            isPaid
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-red-500/20 text-red-300"
                          }`}
                        >
                          {isPaid ? "PAID" : "UNPAID"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFeeId(f.id);
                            setFeeName(f.applicant_name);
                            setFeePhone(f.phone || "");
                            setFeeMethod(f.payment_method === "ONLINE" ? "ONLINE" : "CASH");
                            setFeeStatus(f.payment_status === "PAID" ? "PAID" : "UNPAID");
                            setFeeGroup(f.preferred_group);
                            setFeeAmount(String(f.amount));
                            setFeeDate(
                              f.fee_date ||
                                (f.paid_at ? f.paid_at.slice(0, 10) : f.created_at.slice(0, 10))
                            );
                            setFeeMonth(f.fee_month);
                          }}
                          className="rounded-lg bg-white/[0.06] p-1.5 text-[#CBD5E1] hover:text-white cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFee(f.id)}
                          className="rounded-lg bg-white/[0.06] p-1.5 text-[#8B98AD] hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}

                {filteredFees.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-[#10151F] p-5 text-center text-xs text-[#8B98AD]">
                    No fee entries yet.
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        );
      })()}
    </div>
  );
}
