"use client";

import React from "react";
import { QRCodeSVG } from "qrcode.react";
import { X, ShieldCheck, Award, Phone, Droplets, Calendar } from "lucide-react";
import { KufcCrest } from "./ClubCrest";
import type { Player } from "@/lib/types";

export function PlayerIdModal({
  player,
  onClose,
}: {
  player: Player | null;
  onClose: () => void;
}) {
  if (!player) return null;

  const qrPayload = JSON.stringify({
    club: "KUFC",
    id: player.id,
    name: player.name,
    jersey: player.jersey_number,
    group: player.group_tier,
    pos: player.position,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#F2B705]/45 bg-gradient-to-b from-[#0F1B2E] via-[#090E17] to-[#070A0F] shadow-2xl">
        {/* Top Crest Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0F5CA8]/20 px-5 py-4">
          <div className="flex items-center gap-3">
            <KufcCrest size={40} />
            <div>
              <p className="font-display text-lg font-extrabold tracking-wide text-white">
                OFFICIAL CLUB ID CARD
              </p>
              <p className="text-[11px] font-semibold text-[#F2B705]">
                KHAJRANA UNITED FC · ESTD 2013
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Player Identity Body */}
        <div className="p-5">
          <div className="flex items-center gap-4">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#F2B705]/60 bg-[#0D131E]">
              {player.photo_url ? (
                <img
                  src={player.photo_url}
                  alt={player.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-display text-4xl font-extrabold text-[#F2B705]">
                  #{player.jersey_number}
                </span>
              )}
              <span className="absolute bottom-1 right-1 rounded bg-[#070A0F]/90 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#F2B705]">
                GRP {player.group_tier}
              </span>
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="rounded bg-[#0F5CA8]/30 px-2 py-0.5 text-[10px] font-bold text-[#7CC0FF]">
                  KUFC
                </span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  {player.position}
                </span>
              </div>
              <h3 className="mt-1.5 truncate font-display text-2xl font-extrabold text-white">
                {player.name}
              </h3>
              <p className="font-mono-num text-xs text-[#8B98AD]">
                ID: {player.id} · Age {player.age} · Jersey #{player.jersey_number}
              </p>
              {player.award_title && (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#F2B705]">
                  <Award className="h-3.5 w-3.5" /> {player.award_title}
                </p>
              )}
            </div>
          </div>

          {/* Stats Strip */}
          <div className="mt-4 grid grid-cols-4 gap-2 rounded-2xl border border-white/[0.08] bg-[#070A0F]/80 p-3 text-center">
            <div>
              <p className="text-[10px] uppercase text-[#64748B]">Matches</p>
              <p className="font-display text-xl font-bold tabular-nums text-white">
                {player.matches_played}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-[#64748B]">Goals</p>
              <p className="font-display text-xl font-bold tabular-nums text-[#F2B705]">
                {player.goals}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-[#64748B]">Assists</p>
              <p className="font-display text-xl font-bold tabular-nums text-[#68B2FF]">
                {player.assists}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase text-[#64748B]">Attend %</p>
              <p className="font-display text-xl font-bold tabular-nums text-emerald-400">
                {player.attendance_rate ?? 100}%
              </p>
            </div>
          </div>

          {/* QR Verification & Emergency Meta */}
          <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
            <div className="space-y-1.5 text-xs">
              <p className="flex items-center gap-1.5 text-[#CBD5E1]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F2B705]" />
                Verified by Coach Ubed R Khan
              </p>
              <p className="flex items-center gap-1.5 text-[#8B98AD]">
                <Calendar className="h-3.5 w-3.5" /> Joined {player.joined_year} · Size{" "}
                {player.jersey_size || "M"}
              </p>
              {player.blood_group && (
                <p className="flex items-center gap-1.5 text-rose-300">
                  <Droplets className="h-3.5 w-3.5" /> Blood Group: {player.blood_group}
                </p>
              )}
              {(player.phone || player.guardian_phone) && (
                <p className="flex items-center gap-1.5 font-mono-num text-[11px] text-[#8B98AD]">
                  <Phone className="h-3.5 w-3.5" /> {player.guardian_phone || player.phone}
                </p>
              )}
            </div>

            <div className="shrink-0 rounded-xl bg-white p-2">
              <QRCodeSVG value={qrPayload} size={80} bgColor="#FFFFFF" fgColor="#070A0F" />
            </div>
          </div>

          {player.promotion_note && (
            <p className="mt-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] text-[#94A3B8]">
              <span className="font-bold text-white">Coach Note:</span> {player.promotion_note}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
