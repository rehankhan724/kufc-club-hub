"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { KufcCrest } from "./ClubCrest";

export function FootballTransitionOverlay({
  visible,
  mode,
  userName,
  userRole,
}: {
  visible: boolean;
  mode: "LOGIN" | "LOGOUT";
  userName?: string;
  userRole?: "COACH" | "PLAYER";
}) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden px-6 ${
            mode === "LOGIN" ? "bg-[#04060A]/65" : "bg-[#04060A]/96"
          }`}
        >
          {/* Fast GPU-only radial stadium light */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(15,92,168,0.22),rgba(4,6,10,0.88)_70%)]" />

          <div
            className={`relative z-10 flex flex-col items-center text-center ${
              mode === "LOGIN" ? "mt-28 sm:mt-36" : ""
            }`}
          >
            <motion.div
              initial={{ scale: 0.78, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 22 }}
              className="mb-3"
            >
              <KufcCrest size={56} />
            </motion.div>

            <motion.span
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="font-mono-num text-[11px] font-bold uppercase tracking-[0.26em] text-[#F2B705]"
            >
              {mode === "LOGIN" ? "KICK-OFF · ENTERING CLUB" : "FULL TIME · SIGNED OUT"}
            </motion.span>

            <motion.h2
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: 0.28, delay: 0.1 }}
              className="mt-1.5 font-display text-3xl font-extrabold uppercase tracking-wider text-white sm:text-4xl"
            >
              {mode === "LOGIN"
                ? `Welcome, ${userName || "Member"}`
                : "See You On The Pitch"}
            </motion.h2>

            {mode === "LOGIN" && (
              <span
                className={`mt-2.5 rounded-full px-3.5 py-1 font-mono-num text-[10px] font-bold uppercase tracking-wider ${
                  userRole === "COACH"
                    ? "bg-[#F2B705] text-[#070A0F]"
                    : "bg-[#0F5CA8] text-white"
                }`}
              >
                {userRole === "COACH" ? "Coach Access Ready" : "Player Access Ready"}
              </span>
            )}

            <div className="mt-5 h-1 w-44 overflow-hidden rounded-full bg-white/15">
              <motion.div
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: mode === "LOGIN" ? 1.0 : 0.65, ease: "easeOut" }}
                className="h-full bg-gradient-to-r from-[#0F5CA8] via-[#388BFF] to-[#F2B705]"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
