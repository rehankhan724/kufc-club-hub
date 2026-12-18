"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Clock,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  UserCheck,
  Radio,
  ArrowRight,
  Calendar,
  Users,
  Trophy,
  Film,
} from "lucide-react";
import { useApp } from "@/components/AppContext";
import { KufcCrest } from "@/components/ClubCrest";
import ShinyText from "@/components/ShinyText";
import RotatingText from "@/components/RotatingText";
import SplitFlapText from "@/components/SplitFlapText";
import SplitText from "@/components/SplitText";
import type { ScheduleSession } from "@/lib/types";

interface LatestBroadcast {
  id: string;
  club_status: "OPEN" | "CLOSED" | "INFO";
  title: string;
  message: string;
  session_time: string;
  notes_json: string;
  scheduled_at: string;
  sender: string;
  created_at: string;
}

interface HomePayload {
  latestBroadcast?: LatestBroadcast | null;
  allSchedules: ScheduleSession[];
  playerStats?: { total: number; groupA: number; groupB: number; groupC: number };
  todayAttendance: { totalMarked: number; presentCount: number };
  feeSummary: { paidCount: number; dueCount: number };
}

function AnimatedStat({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frame = 0;
    const totalFrames = 18;
    const id = setInterval(() => {
      frame += 1;
      const progress = 1 - Math.pow(1 - frame / totalFrames, 3);
      setDisplay(Math.round(value * progress));
      if (frame >= totalFrames) {
        clearInterval(id);
        setDisplay(value);
      }
    }, 22);
    return () => clearInterval(id);
  }, [value]);

  return <>{display}</>;
}

export default function ClubHubPage() {
  const { user, role } = useApp();
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    try {
      const ovRes = await fetch("/api/overview", { cache: "no-store" });
      if (ovRes.ok) setData(await ovRes.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="h-20 animate-pulse rounded-2xl bg-[#10151F]" />
        <div className="h-44 animate-pulse rounded-2xl bg-[#10151F]" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-28 animate-pulse rounded-2xl bg-[#10151F]" />
          <div className="h-28 animate-pulse rounded-2xl bg-[#10151F]" />
        </div>
      </div>
    );
  }

  const latest = data.latestBroadcast;
  let notesList: string[] = [];
  if (latest?.notes_json) {
    try {
      notesList = JSON.parse(latest.notes_json);
    } catch {
      notesList = [];
    }
  }
  const effectiveDate = (latest?.scheduled_at || latest?.created_at || "").slice(0, 10);

  const comingSoonItems = [
    {
      href: "/squad",
      title: "Squad & Promotions",
      sub: "Committee Tiers & Cards",
      icon: Users,
    },
    {
      href: "/tournaments",
      title: "Tournaments & Tours",
      sub: "Fixtures & Outstation Cups",
      icon: Trophy,
    },
    {
      href: "/media",
      title: "Media & History",
      sub: "Gallery & 2013 Legacy",
      icon: Film,
    },
  ];

  const surfaceCard =
    "rounded-2xl border border-white/[0.09] bg-gradient-to-b from-[#131A27] to-[#0E131D] shadow-[0_10px_28px_rgba(0,0,0,0.32)]";

  return (
    <div className="space-y-5">
      {/* SIGNED-IN MEMBER CARD */}
      {user && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className={`${surfaceCard} p-3.5`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F2B705]/25 bg-[#161D2B] text-[#F2B705]">
                {role === "COACH" ? (
                  <ShieldCheck className="h-5 w-5" />
                ) : (
                  <UserCheck className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-bold leading-tight text-[#F8FAFC]">{user.name}</p>
                  <span className="rounded bg-[#F2B705] px-1.5 py-0.5 font-mono-num text-[9px] font-extrabold tracking-wider text-[#090C11]">
                    {role}
                  </span>
                </div>
                <p className="font-mono-num text-[11px] text-[#8E9BAE]">{user.identifier}</p>
              </div>
            </div>

            <Link
              href={role === "COACH" ? "/coach" : "/player"}
              className="group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/12 bg-[#161D2B] px-3.5 py-2 text-xs font-bold text-[#F8FAFC] transition hover:border-[#F2B705]/50 hover:text-[#F2B705]"
            >
              <span>{role === "COACH" ? "Coach Studio" : "My Progress"}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </motion.div>
      )}

      {/* CLUB HERO / DAILY COACH BROADCAST */}
      {latest ? (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.04 }}
          className={`relative overflow-hidden ${surfaceCard} p-5 sm:p-6`}
        >
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] ${
              latest.club_status === "OPEN"
                ? "bg-emerald-500"
                : latest.club_status === "CLOSED"
                ? "bg-red-500"
                : "bg-[#F2B705]"
            }`}
          />

          <motion.div
            animate={{ x: ["-130%", "230%"] }}
            transition={{ duration: 4.5, repeat: Infinity, repeatDelay: 3.5, ease: "easeInOut" }}
            className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent"
          />

          <div className="relative flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono-num text-[10px] font-bold ${
                latest.club_status === "OPEN"
                  ? "bg-emerald-500/15 text-emerald-300"
                  : latest.club_status === "CLOSED"
                  ? "bg-red-500/15 text-red-300"
                  : "bg-[#F2B705]/15 text-[#F2B705]"
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              GROUND NOTICE · {latest.club_status}
            </span>
            <span className="font-mono-num text-[11px] text-[#8E9BAE]">
              <Calendar className="mr-1 inline h-3 w-3" />
              {effectiveDate}
            </span>
          </div>

          <SplitText
            text={latest.title}
            tag="h1"
            className="relative mt-3 justify-start text-left font-display text-3xl font-extrabold uppercase tracking-wide text-[#F8FAFC] sm:text-4xl"
          />

          <div className="relative mt-2.5 flex flex-wrap items-center gap-2.5">
            <SplitFlapText
              words={[
                latest.club_status === "OPEN"
                  ? "CLUB OPEN"
                  : latest.club_status === "CLOSED"
                  ? "CLUB CLOSED"
                  : "CLUB NOTICE",
              ]}
              loop={false}
              fontSize={13}
              gap={3}
              padTo={11}
              flipsPerChar={5}
              tileColor="#161D2B"
              textColor="#F2B705"
            />
            {latest.session_time && (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#F2B705]/30 bg-[#161D2B] px-3 py-1.5 font-mono-num text-xs font-bold text-[#F2B705] sm:text-sm">
                <Clock className="h-3.5 w-3.5" />
                <span>{latest.session_time}</span>
              </div>
            )}
          </div>

          {latest.message && (
            <p className="relative mt-3 text-xs leading-relaxed text-[#CBD5E1]">{latest.message}</p>
          )}

          {notesList.length > 0 && (
            <div className="relative mt-3 rounded-xl border border-white/[0.07] bg-[#090C11] p-3.5">
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {notesList.map((item, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-xs font-semibold text-[#F8FAFC]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#F2B705]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="relative mt-3 flex items-center justify-between text-[11px] text-[#8E9BAE]">
            <span>By {latest.sender}</span>
            {role === "COACH" && (
              <Link href="/coach" className="whitespace-nowrap font-bold text-[#F2B705] hover:underline">
                Manage →
              </Link>
            )}
          </div>
        </motion.section>
      ) : (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.04 }}
          className={`relative overflow-hidden ${surfaceCard} p-5 sm:p-6`}
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#F2B705]/80 to-transparent" />

          <div className="relative flex flex-col items-center text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <KufcCrest size={52} className="shrink-0" />
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#161D2B] px-2.5 py-1 font-mono-num text-[10px] font-bold uppercase leading-none tracking-wider text-[#F2B705]">
                  <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#F2B705]" />
                  <RotatingText
                    texts={["EST. 2013 · INDORE", "KHAJRANA UNITED FC", "COACH UBED R KHAN"]}
                    rotationInterval={2600}
                  />
                </div>
                <h1 className="mt-1.5 font-display text-2xl font-extrabold uppercase tracking-wide text-[#F8FAFC] sm:text-3xl">
                  <ShinyText
                    text="KUFC CLUB HUB"
                    color="#F8FAFC"
                    shineColor="#F2B705"
                    speed={2.2}
                  />
                </h1>
                <p className="mt-0.5 text-xs text-[#8E9BAE]">
                  {role === "COACH"
                    ? "Send today's ground status & session update to players."
                    : "Coach's daily ground notice will appear here."}
                </p>
                <div className="mt-2.5 flex justify-center sm:justify-start">
                  <SplitFlapText
                    words={["MATCH READY"]}
                    loop={false}
                    fontSize={13}
                    gap={3}
                    padTo={11}
                    flipsPerChar={5}
                    tileColor="#161D2B"
                    textColor="#F2B705"
                  />
                </div>
              </div>
            </div>

            {role === "COACH" && (
              <Link
                href="/coach"
                className="group mt-4 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#F2B705] px-4 py-2.5 text-xs font-extrabold text-[#090C11] shadow-[0_8px_24px_rgba(242,183,5,0.2)] transition hover:bg-[#FFD147] sm:mt-0"
              >
                <Radio className="h-3.5 w-3.5" />
                <span>Send Notice</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>
        </motion.section>
      )}

      {/* UNIFIED 2x2 CLUB METRICS GRID */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.08 }}
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        <Link
          href={role === "COACH" ? "/coach" : "/player"}
          className={`group ${surfaceCard} p-4 transition hover:border-[#F2B705]/45`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8E9BAE]">Attendance</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.06] bg-[#161D2B] text-[#F2B705]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#F8FAFC]">
            <AnimatedStat value={data.todayAttendance.presentCount || 0} />
            <span className="text-base text-[#64748B]">
              /{data.todayAttendance.totalMarked || 0}
            </span>
          </p>
          <p className="mt-1 inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-[#CBD5E1] group-hover:text-[#F2B705]">
            <span>{role === "COACH" ? "Roll Call" : "My Attendance"}</span>
            <span className="transition-transform group-hover:translate-x-0.5">→</span>
          </p>
        </Link>

        <Link
          href={role === "COACH" ? "/coach" : "/player"}
          className={`group ${surfaceCard} p-4 transition hover:border-[#F2B705]/45`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8E9BAE]">Club Fees</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.06] bg-[#161D2B] text-[#F2B705]">
              <CreditCard className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#F8FAFC]">
            <AnimatedStat value={data.feeSummary.paidCount || 0} />{" "}
            <span className="text-lg font-bold text-[#94A3B8]">Paid</span>
          </p>
          <p className="mt-1 whitespace-nowrap text-[11px] text-[#8E9BAE]">
            {data.feeSummary.dueCount || 0} unpaid
          </p>
        </Link>

        <Link
          href="/players"
          className={`group ${surfaceCard} p-4 transition hover:border-[#F2B705]/45`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8E9BAE]">Players</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.06] bg-[#161D2B] text-[#F2B705]">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#F8FAFC]">
            <AnimatedStat value={data.playerStats?.total || 0} />
          </p>
          <p className="mt-1 whitespace-nowrap font-mono-num text-[10px] font-bold text-[#CBD5E1] group-hover:text-[#F2B705]">
            A:{data.playerStats?.groupA || 0} · B:{data.playerStats?.groupB || 0} · C:
            {data.playerStats?.groupC || 0}
          </p>
        </Link>

        <Link
          href={role === "COACH" ? "/coach" : "/player"}
          className={`group ${surfaceCard} p-4 transition hover:border-[#F2B705]/45`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#8E9BAE]">Practice</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/[0.06] bg-[#161D2B] text-[#F2B705]">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#F8FAFC]">
            <AnimatedStat value={data.allSchedules.length} />
          </p>
          <p className="mt-1 inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold text-[#CBD5E1] group-hover:text-[#F2B705]">
            <span>Timings</span>
            <span className="transition-transform group-hover:translate-x-0.5">→</span>
          </p>
        </Link>
      </motion.section>

      {/* PRACTICE TIMINGS */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.12 }}
        className="space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[#F8FAFC]">
            Practice Timings
          </h2>
          {role === "COACH" && (
            <Link
              href="/coach"
              className="shrink-0 whitespace-nowrap rounded-lg border border-white/12 bg-[#161D2B] px-3 py-1 text-[11px] font-bold text-[#F2B705] transition hover:border-[#F2B705]/45"
            >
              Manage →
            </Link>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {data.allSchedules.length === 0 ? (
            <div className={`flex items-center justify-between gap-3 ${surfaceCard} p-4 sm:col-span-2`}>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#161D2B] text-[#F2B705]">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#F8FAFC]">No Timings Added Yet</p>
                  <p className="text-[11px] text-[#8E9BAE]">
                    Group A · B · C schedule will appear here.
                  </p>
                </div>
              </div>
              {role === "COACH" && (
                <Link
                  href="/coach"
                  className="shrink-0 whitespace-nowrap rounded-xl bg-[#F2B705] px-3 py-1.5 text-[11px] font-bold text-[#090C11] hover:bg-[#FFD147]"
                >
                  + Add
                </Link>
              )}
            </div>
          ) : (
            data.allSchedules.map((s) => {
              const badge =
                s.session_type === "GAME_DAY"
                  ? { label: "MATCH DAY", cls: "bg-[#F2B705]/20 text-[#F2B705]" }
                  : s.session_type === "OFF_DAY"
                  ? { label: "OFF DAY", cls: "bg-red-500/20 text-red-300" }
                  : { label: "PRACTICE", cls: "bg-emerald-500/15 text-emerald-300" };

              return (
                <div key={s.id} className={`${surfaceCard} p-4`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      <span className="rounded bg-[#161D2B] px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#CBD5E1]">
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
                  <h3 className="mt-2 text-sm font-bold text-[#F8FAFC]">{s.title}</h3>
                  <p className="mt-1 text-[11px] text-[#8E9BAE]">
                    {s.day_of_week}
                    {s.session_type !== "OFF_DAY" && s.kit_color ? ` · ${s.kit_color}` : ""}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </motion.section>

      {/* COMING SOON MODULES */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.16 }}
        className="space-y-3"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[#CBD5E1]">
            Coming Soon
          </h2>
          <span className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#F2B705]">
            <ShinyText
              text="Unlocking Soon"
              color="#F2B705"
              shineColor="#FFF6D1"
              speed={2.2}
            />
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {comingSoonItems.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className={`group flex items-center justify-between gap-3 ${surfaceCard} p-3.5 transition hover:border-[#F2B705]/45`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#161D2B] text-[#F2B705] transition-transform group-hover:scale-105">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#F8FAFC] group-hover:text-[#F2B705]">
                      {mod.title}
                    </p>
                    <p className="truncate text-[11px] text-[#8E9BAE]">{mod.sub}</p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-white/10 bg-[#161D2B] px-2.5 py-1 font-mono-num text-[10px] font-bold text-[#F2B705]">
                  <Lock className="h-3 w-3" /> Soon
                </span>
              </Link>
            );
          })}
        </div>
      </motion.section>
    </div>
  );
}
