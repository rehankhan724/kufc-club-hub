"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Lock,
  Users,
  Trophy,
  Film,
  Sparkles,
  Video,
  Volume2,
  Image as ImageIcon,
} from "lucide-react";
import { useApp } from "./AppContext";
import { KufcCrest } from "./ClubCrest";
import ShinyText from "./ShinyText";
import SplitText from "./SplitText";
import BellToggle from "./BellToggle";

export type GateVariant = "SQUAD" | "TOURS" | "MEDIA";

export function ComingSoonGate({
  title,
  variant = "SQUAD",
}: {
  title: string;
  variant?: GateVariant;
  features?: string[];
}) {
  const { showToast } = useApp();
  const [lockPulse, setLockPulse] = useState(0);
  const [notified, setNotified] = useState(false);

  const handleTapVault = () => {
    setLockPulse((n) => n + 1);
    showToast("Coming Soon — Stay Tuned!");
  };

  const handleNotifyToggle = (next: boolean) => {
    setNotified(next);
    if (next) {
      setLockPulse((n) => n + 1);
      showToast("You'll be notified when this unlocks!");
    } else {
      showToast("Notification alert paused");
    }
  };

  const VariantIcon =
    variant === "SQUAD" ? Users : variant === "TOURS" ? Trophy : Film;

  const theme = {
    cardBorder: "border-white/[0.09]",
    topLine: "via-[#F2B705]",
    badgeBg: "border-[#F2B705]/40 bg-[#161D2B] text-[#F2B705]",
    ringOuter: "border-[#F2B705]/40",
    ringInner: "border-t-[#F2B705] border-r-white/25",
    vaultBorder: "border-[#F2B705]/60",
    chipIcon: "bg-[#F2B705] text-[#090C11]",
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-lg items-center justify-center py-4">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className={`relative w-full overflow-hidden rounded-3xl border ${theme.cardBorder} bg-[#10151F] p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.65)] sm:p-8`}
      >
        {/* Sharp Top Accent Hairline */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent ${theme.topLine} to-transparent`}
        />

        {/* Crisp Club Crest */}
        <div className="mb-4 flex justify-center">
          <div className="rounded-full border border-white/10 bg-[#090C11] p-1.5">
            <KufcCrest size={38} />
          </div>
        </div>

        {/* Crisp Animated Gyro Vault Emblem */}
        <div className="relative mx-auto flex h-32 w-32 items-center justify-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
            className={`absolute inset-0 rounded-full border border-dashed ${theme.ringOuter}`}
          />

          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
            className={`absolute inset-3 rounded-full border-2 border-l-transparent border-b-transparent ${theme.ringInner}`}
          />

          {/* Crisp Expanding Ring on Tap */}
          <AnimatePresence>
            {lockPulse > 0 && (
              <motion.div
                key={`wave-${lockPulse}`}
                initial={{ scale: 0.75, opacity: 0.9 }}
                animate={{ scale: 1.5, opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: "easeOut" }}
                className="pointer-events-none absolute inset-6 rounded-full border-2 border-[#F2B705]"
              />
            )}
          </AnimatePresence>

          <motion.button
            key={`btn-${lockPulse}`}
            type="button"
            onClick={handleTapVault}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            animate={
              lockPulse > 0
                ? { rotate: [0, -10, 10, -5, 5, 0] }
                : {}
            }
            transition={{ duration: 0.4 }}
            aria-label="Locked Feature Vault"
            className={`relative z-10 flex h-16 w-16 cursor-pointer items-center justify-center rounded-2xl border-2 ${theme.vaultBorder} bg-[#070B12] text-[#F2B705]`}
          >
            <Lock className="h-7 w-7" />
            <span
              className={`absolute -bottom-2 -right-2 flex h-7 w-7 items-center justify-center rounded-xl border border-[#0B111C] ${theme.chipIcon}`}
            >
              <VariantIcon className="h-3.5 w-3.5" />
            </span>
          </motion.button>
        </div>

        {/* Crisp Coming Soon Pill */}
        <div
          className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 font-mono-num text-[10px] font-bold uppercase tracking-[0.22em] ${theme.badgeBg}`}
        >
          <Sparkles className="h-3 w-3" />
          <ShinyText
            text="Coming Soon"
            color="#F2B705"
            shineColor="#FFF6D1"
            speed={2.1}
          />
        </div>

        <SplitText
          text={title}
          tag="h1"
          className="mt-3 w-full font-display text-3xl font-extrabold uppercase tracking-wide text-white sm:text-4xl"
        />

        {/* Variant-Specific Crisp Showcase */}
        {variant === "SQUAD" && (
          <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#090C11] p-3">
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "GRP C", sub: "Beginners" },
                { label: "GRP B", sub: "Developing" },
                { label: "GRP A", sub: "Elite" },
              ].map((g, i) => (
                <motion.div
                  key={g.label}
                  animate={{ y: [0, -3, 0] }}
                  transition={{
                    duration: 2.6,
                    delay: i * 0.25,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="rounded-xl border border-white/[0.08] bg-[#161D2B] py-3"
                >
                  <p className="font-mono-num text-[10px] font-extrabold text-[#F2B705]">
                    {g.label}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-[#E2E8F0]">{g.sub}</p>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {variant === "MEDIA" && (
          <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#090C11] p-3">
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "VIDEO", icon: Video },
                { label: "AUDIO", icon: Volume2 },
                { label: "PHOTOS", icon: ImageIcon },
              ].map((item, idx) => {
                const MediaIcon = item.icon;
                return (
                  <motion.div
                    key={item.label}
                    animate={{ y: [0, -3, 0] }}
                    transition={{
                      duration: 2.5,
                      delay: idx * 0.25,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    className="flex flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#161D2B] py-3"
                  >
                    <MediaIcon className="h-5 w-5 text-[#F2B705]" />
                    <span className="mt-1.5 font-mono-num text-[10px] font-bold tracking-wider text-[#E2E8F0]">
                      {item.label}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </div>
        )}

        {/* Crisp Centered BellToggle Notify Me Button */}
        <div className="mt-6 flex justify-center">
          <BellToggle
            pressed={notified}
            onChange={handleNotifyToggle}
            offLabel="Notify Me"
            onLabel="You'll Be Notified"
            color="#070A0F"
            background="#F2B705"
            onColor="#6EE7B7"
            onBackground="#102A22"
            size="md"
            waves
            clapper
            revealBounce={0.12}
          />
        </div>
      </motion.div>
    </div>
  );
}
