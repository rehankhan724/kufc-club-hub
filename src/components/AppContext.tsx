"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { UserRole } from "@/lib/types";
import { triggerHaptic } from "@/lib/haptics";

export interface AuthUser {
  id: string;
  name: string;
  role: "COACH" | "PLAYER";
  identifier: string;
}

interface AppContextValue {
  user: AuthUser | null;
  role: UserRole;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  signOut: () => Promise<void>;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    const isErr = msg.toLowerCase().includes("error");
    triggerHaptic(isErr ? "error" : "success");
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void refreshAuth();
    }, 0);
    return () => clearTimeout(t);
  }, [refreshAuth]);

  // Global haptic vibration on any interactive tap/click across the entire app
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        "button, a[href], [role='button'], select, input[type='checkbox'], input[type='radio']"
      );
      if (interactive && !interactive.hasAttribute("disabled")) {
        triggerHaptic("tap");
      }
    };
    document.addEventListener("click", onClick, { passive: true });
    return () => document.removeEventListener("click", onClick);
  }, []);

  const signOut = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    showToast("Signed out");
  }, [showToast]);

  const role: UserRole = user ? user.role : "PUBLIC";

  return (
    <AppContext.Provider
      value={{ user, role, authLoading, refreshAuth, signOut, toastMessage, showToast }}
    >
      {children}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key={toastMessage}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-20 right-4 z-50 md:bottom-6 md:right-6"
          >
            <div className="flex items-center gap-2.5 rounded-xl border border-[#F2B705]/45 bg-[#10151F] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] shadow-[0_14px_38px_rgba(0,0,0,0.65)]">
              <span className="h-2 w-2 rounded-full bg-[#F2B705]" />
              <span>{toastMessage}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
