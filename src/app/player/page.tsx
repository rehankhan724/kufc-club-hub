"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  TrendingUp,
  Receipt,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { KufcCrest } from "@/components/ClubCrest";
import type { FeeAndRegistration, Player, ScheduleSession } from "@/lib/types";

export default function PlayerProgressPage() {
  const { user } = useApp();
  const [players, setPlayers] = useState<Player[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [schedules, setSchedules] = useState<ScheduleSession[]>([]);
  const [fees, setFees] = useState<FeeAndRegistration[]>([]);
  const [historySummary, setHistorySummary] = useState<
    Array<{ session_date: string; session_type: string; present: number; total: number }>
  >([]);
  const [receiptModal, setReceiptModal] = useState<FeeAndRegistration | null>(null);

  const loadAll = useCallback(async () => {
    const [pRes, sRes, fRes, aRes] = await Promise.all([
      fetch("/api/players", { cache: "no-store" }),
      fetch("/api/schedules", { cache: "no-store" }),
      fetch("/api/fees", { cache: "no-store" }),
      fetch("/api/attendance", { cache: "no-store" }),
    ]);

    if (pRes.ok) {
      const list = ((await pRes.json()).players || []) as Player[];
      const active = list.filter((p) => p.category !== "OLD");
      setPlayers(active);
      if (active.length > 0) {
        const uName = user?.name?.trim().toLowerCase() || "";
        const uFirst = uName.split(/\s+/)[0] || "";
        const matched =
          active.find((p) => uName && p.name.trim().toLowerCase() === uName) ||
          active.find((p) => uFirst && p.name.trim().toLowerCase() === uFirst) ||
          active[0];
        setSelectedId((prev) => prev || matched.id);
      }
    }
    if (sRes.ok) setSchedules((await sRes.json()).schedules || []);
    if (fRes.ok) setFees((await fRes.json()).records || []);
    if (aRes.ok) setHistorySummary((await aRes.json()).historySummary || []);
  }, [user?.name]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  const currentPlayer = players.find((p) => p.id === selectedId) || players[0];
  const playerFees = fees.filter(
    (f) =>
      f.player_id === currentPlayer?.id ||
      (user && f.applicant_name.toLowerCase() === user.name.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <span className="font-mono-num text-[11px] font-bold uppercase tracking-wider text-[#F2B705]">
            Player Hub
          </span>
          <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-wide text-white">
            Progress, Attendance & Fees
          </h1>
        </div>

        {players.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-white/15 bg-[#10151F] px-3 py-2 text-xs font-semibold text-white"
          >
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.position ? ` (${p.position})` : ""} · Grade {p.group_tier}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Progress & Attendance Summary */}
      {!currentPlayer && (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#10151F] p-6 text-center text-xs text-[#8B98AD]">
          No player profiles added yet. Once Coach adds the OG squad list, your stats & attendance will appear here.
        </div>
      )}

      {currentPlayer && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/[0.08] bg-[#10151F] p-4">
            <div className="flex items-center justify-between text-[#8B98AD]">
              <span className="text-[11px] font-semibold">Current Group</span>
              <TrendingUp className="h-4 w-4 text-[#F2B705]" />
            </div>
            <p className="mt-1.5 font-display text-3xl font-extrabold text-white">
              Grade {currentPlayer.group_tier}
            </p>
            <p className="text-[11px] text-[#8B98AD]">
              {currentPlayer.position || "Squad Player"}
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#10151F] p-4">
            <div className="flex items-center justify-between text-[#8B98AD]">
              <span className="text-[11px] font-semibold">Attendance</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-1.5 font-display text-3xl font-extrabold text-emerald-400">
              {currentPlayer.attendance_rate ?? 100}%
            </p>
            <p className="text-[11px] text-[#8B98AD]">On-ground discipline</p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#10151F] p-4">
            <span className="text-[11px] font-semibold text-[#8B98AD]">Matches</span>
            <p className="mt-1.5 font-display text-3xl font-extrabold text-white">
              {currentPlayer.matches_played}
            </p>
            <p className="text-[11px] text-[#8B98AD]">
              {currentPlayer.goals}G · {currentPlayer.assists}A
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#10151F] p-4">
            <div className="flex items-center justify-between text-[#8B98AD]">
              <span className="text-[11px] font-semibold">Fee Status</span>
              <CreditCard className="h-4 w-4 text-[#F2B705]" />
            </div>
            <p className="mt-1.5 font-display text-3xl font-extrabold text-white">
              {playerFees[0]?.payment_status === "PAID" ? "PAID" : "UNPAID"}
            </p>
            <p className="text-[11px] text-[#8B98AD]">
              {playerFees[0]?.fee_month || "Current Month"}
            </p>
          </div>
        </div>
      )}

      {currentPlayer && (
        <div className="rounded-3xl border border-white/[0.09] bg-[#10151F] p-5">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              {/* Animated SVG Attendance & Discipline Ring */}
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 34}
                    strokeDashoffset={
                      2 * Math.PI * 34 * (1 - Math.min(currentPlayer.attendance_rate ?? 100, 100) / 100)
                    }
                  />
                </svg>
                <span className="absolute font-display text-xl font-extrabold text-white">
                  {currentPlayer.attendance_rate ?? 100}%
                </span>
              </div>

              <div>
                <span className="rounded bg-[#F2B705]/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#F2B705]">
                  {(currentPlayer.attendance_rate ?? 100) >= 85
                    ? "MATCHDAY READY"
                    : "BUILD CONSISTENCY"}
                </span>
                <h2 className="mt-1.5 font-display text-2xl font-extrabold text-white">
                  Group {currentPlayer.group_tier} · {currentPlayer.position}
                </h2>
                <p className="text-xs text-[#8B98AD]">
                  {currentPlayer.group_tier === "C"
                    ? "Next Step: Group B Promotion"
                    : currentPlayer.group_tier === "B"
                    ? "Next Step: Group A Senior Squad"
                    : "Senior Competitive Squad (15–30)"}
                </p>
              </div>
            </div>

            <div className="min-w-48 space-y-1.5">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className="text-[#8B98AD]">Promotion Readiness</span>
                <span className="font-mono-num text-[#F2B705]">
                  {currentPlayer.attendance_rate ?? 100}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${Math.min(currentPlayer.attendance_rate ?? 100, 100)}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[#F2B705]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {currentPlayer?.promotion_note && (
        <div className="rounded-2xl border border-[#F2B705]/30 bg-[#10151F] p-4">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#F2B705]">
            Coach Remarks
          </p>
          <p className="mt-1 text-xs text-white">{currentPlayer.promotion_note}</p>
        </div>
      )}

      {/* Practice Timings & Fee Receipts */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-3 lg:col-span-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase text-white">
            <Clock className="h-4.5 w-4.5 text-[#F2B705]" /> Practice Timings
          </h2>
          {schedules.map((s) => {
            const badge =
              s.session_type === "GAME_DAY"
                ? { label: "MATCH DAY", cls: "bg-[#F2B705]/20 text-[#F2B705]" }
                : s.session_type === "OFF_DAY"
                ? { label: "OFF DAY", cls: "bg-red-500/20 text-red-300" }
                : { label: "PRACTICE", cls: "bg-emerald-500/15 text-emerald-300" };

            return (
              <div
                key={s.id}
                className="rounded-2xl border border-white/[0.08] bg-[#10151F] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    <span className="rounded bg-white/[0.06] px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#CBD5E1]">
                      {s.group_tier === "ALL" ? "ALL" : `GRADE ${s.group_tier}`}
                    </span>
                  </div>
                  {s.session_type !== "OFF_DAY" && s.start_time && (
                    <span className="font-mono-num text-xs font-bold text-[#F2B705]">
                      {s.start_time}
                      {s.end_time ? ` – ${s.end_time}` : ""}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm font-bold text-white">{s.title}</p>
                <p className="mt-0.5 text-[11px] text-[#8B98AD]">
                  {s.day_of_week}
                  {s.session_type !== "OFF_DAY" && s.kit_color ? ` · ${s.kit_color}` : ""}
                </p>
              </div>
            );
          })}
        </div>

        <div className="min-w-0 space-y-3 lg:col-span-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase text-white">
            <CreditCard className="h-4.5 w-4.5 text-[#F2B705]" /> Club Fee & Attendance Log
          </h2>

          {(playerFees.length > 0 ? playerFees : fees.slice(0, 3)).map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#10151F] p-4"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{f.applicant_name}</p>
                <p className="font-mono-num text-[11px] text-[#8B98AD]">
                  Grade {f.preferred_group} · {f.fee_month} · ₹{f.amount} ·{" "}
                  {f.payment_method || "CASH"}
                  {f.fee_date ? ` · ${f.fee_date}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                    f.payment_status === "PAID"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-red-500/20 text-red-300"
                  }`}
                >
                  {f.payment_status === "PAID" ? "PAID" : "UNPAID"}
                </span>
                {f.payment_status === "PAID" && (
                  <button
                    onClick={() => setReceiptModal(f)}
                    className="rounded-lg border border-white/15 px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
                  >
                    <Receipt className="inline h-3 w-3 text-[#F2B705]" /> Receipt
                  </button>
                )}
              </div>
            </div>
          ))}

          {historySummary.slice(0, 4).map((h, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#10151F] px-4 py-2.5 text-xs"
            >
              <span className="font-mono-num text-white">{h.session_date}</span>
              <span className="text-[#8B98AD]">{h.session_type}</span>
              <span className="font-mono-num font-bold text-emerald-400">
                {h.present}/{h.total} Present
              </span>
            </div>
          ))}
        </div>
      </div>

      {receiptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-[#F2B705]/45 bg-[#10151F] p-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <KufcCrest size={36} />
                <div>
                  <p className="font-display text-lg font-bold text-white">FEE RECEIPT</p>
                  <p className="font-mono-num text-[10px] text-[#F2B705]">
                    {receiptModal.receipt_no}
                  </p>
                </div>
              </div>
              <button onClick={() => setReceiptModal(null)} className="text-[#8B98AD]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#8B98AD]">Player</span>
                <span className="font-bold text-white">{receiptModal.applicant_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8B98AD]">Month</span>
                <span className="font-mono-num text-white">{receiptModal.fee_month}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8B98AD]">Paid</span>
                <span className="font-display text-xl font-bold text-emerald-400">
                  ₹{receiptModal.amount}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
