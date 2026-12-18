"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Lock,
  Mail,
  User,
  KeyRound,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { KufcCrest } from "@/components/ClubCrest";
import { Football3DCanvas } from "@/components/Football3DCanvas";
import { FootballTransitionOverlay } from "@/components/FootballTransitionOverlay";
import { useApp } from "@/components/AppContext";
import { validateStrictEmail } from "@/lib/emailValidation";
import SplitText from "@/components/SplitText";
import ShinyText from "@/components/ShinyText";

type AuthMode = "SIGNIN" | "SIGNUP" | "FORGOT";

function SignInContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode") === "forgot" ? "FORGOT" : "SIGNIN";

  const { user, authLoading, refreshAuth } = useApp();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [name, setName] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  // Forgot Password flow state
  const [resetStep, setResetStep] = useState<"REQUEST" | "VERIFY">("REQUEST");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Football 3D Tunnel Transition State
  const [tunnelOpen, setTunnelOpen] = useState(false);

  // If already logged in from first visit, open app directly
  useEffect(() => {
    if (!authLoading && user && !tunnelOpen) {
      router.replace("/");
    }
  }, [authLoading, user, tunnelOpen, router]);
  const [signedUser, setSignedUser] = useState<{
    name: string;
    role: "COACH" | "PLAYER";
  } | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError("");
    setInfoMsg("");
    setConfirmPassword("");
    if (next === "FORGOT") setResetStep("REQUEST");
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");

    const emailCheck = validateStrictEmail(email);
    if (!emailCheck.ok) {
      setError(emailCheck.error);
      return;
    }

    if (mode === "SIGNUP") {
      if (name.trim().length < 2) {
        setError("Please enter your full name");
        return;
      }
      if (password.trim().length < 6) {
        setError("Password must be at least 6 characters");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match. Please enter the same password.");
        return;
      }
    }

    setSubmitting(true);

    try {
      const endpoint = mode === "SIGNIN" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "SIGNIN"
          ? { email: emailCheck.email, password }
          : {
              name: name.trim(),
              email: emailCheck.email,
              password,
              confirmPassword,
              club_code: "KUFC",
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Authentication failed");
        return;
      }

      await refreshAuth();
      setSignedUser({ name: data.user.name, role: data.user.role });
      setTunnelOpen(true);

      setTimeout(() => {
        router.push("/");
      }, 1050);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfoMsg("");
    setSubmitting(true);

    try {
      if (resetStep === "REQUEST") {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Unable to process request");
          return;
        }
        setInfoMsg(data.message);
        setResetStep("VERIFY");
      } else {
        const res = await fetch("/api/auth/forgot-password", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, code: resetCode, newPassword }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Invalid or expired reset code");
          return;
        }
        setInfoMsg("Password updated. You can sign in now.");
        switchMode("SIGNIN");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#04060B] px-4 py-10">
      {/* Live 3D WebGL Stadium & Rotating Football Canvas (reused for KICKOFF!) */}
      <Football3DCanvas
        mode={tunnelOpen ? "KICKOFF" : "AMBIENT"}
        className="fixed inset-0 z-0 h-full w-full"
      />

      {/* Subtle Stadium Depth Gradient */}
      <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(circle_at_50%_62%,rgba(4,6,11,0.45),rgba(4,6,11,0.84)_75%)]" />

      {/* Crisp Auth Container (no preserve-3d text blur) */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: tunnelOpen ? 0 : 1, y: 0 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className="relative z-10 mt-20 w-full max-w-[420px] sm:mt-24"
      >
        {/* Top Dual-Crest Lockup */}
        <div className="mb-5 flex flex-col items-center text-center">
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 20 }}
            className="mb-2.5"
          >
            <KufcCrest size={54} />
          </motion.div>

          <p className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.22em] text-[#94A3B8]">
            <ShinyText
              text="Khajrana United FC · Est. 2013"
              color="#94A3B8"
              shineColor="#F2B705"
              speed={2.8}
            />
          </p>

          <SplitText
            text={
              mode === "SIGNIN"
                ? "Member Portal Sign In"
                : mode === "SIGNUP"
                ? "Create Member Account"
                : "Reset Your Password"
            }
            tag="h1"
            className="mt-1 w-full text-2xl font-bold tracking-tight text-white"
          />
        </div>

        {/* Clean Obsidian Depth Auth Card (no expensive backdrop-blur over WebGL) */}
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.12] bg-[#090E17]/94 p-6 shadow-[0_28px_80px_rgba(0,0,0,0.85)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#F2B705]/60 to-transparent" />

          {mode !== "FORGOT" && (
            <div className="mb-5 grid grid-cols-2 rounded-xl border border-white/[0.08] bg-[#060910] p-1">
              {(["SIGNIN", "SIGNUP"] as const).map((tab) => {
                const active = mode === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => switchMode(tab)}
                    className={`relative z-10 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      active ? "text-white" : "text-[#64748B] hover:text-[#CBD5E1]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="authSegment3D"
                        transition={{ type: "spring", stiffness: 450, damping: 35 }}
                        className="absolute inset-0 -z-10 rounded-lg border border-white/10 bg-[#131D2E]"
                      />
                    )}
                    {tab === "SIGNIN" ? "Sign In" : "Sign Up"}
                  </button>
                );
              })}
            </div>
          )}

          {mode === "FORGOT" ? (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <button
                type="button"
                onClick={() => switchMode("SIGNIN")}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8B98AD] hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </button>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  Registered Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className="w-full rounded-xl border border-white/10 bg-[#060910] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-[#475569] outline-none transition focus:border-[#1D76D2]"
                  />
                </div>
              </div>

              {resetStep === "VERIFY" && (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                      6-Digit Reset Code
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#64748B]" />
                      <input
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder="Enter 6-digit code"
                        required
                        className="w-full rounded-xl border border-white/10 bg-[#060910] py-2.5 pl-10 pr-3.5 font-mono-num text-sm text-white placeholder:text-[#475569] outline-none focus:border-[#1D76D2]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                      New Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#64748B]" />
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        required
                        className="w-full rounded-xl border border-white/10 bg-[#060910] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-[#475569] outline-none focus:border-[#1D76D2]"
                      />
                    </div>
                  </div>
                </>
              )}

              {infoMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-[#1D76D2]/30 bg-[#0F5CA8]/10 px-3 py-2.5 text-xs text-[#93C5FD]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{infoMsg}</span>
                </div>
              )}

              {error && (
                <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F5CA8] py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D76D2] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : resetStep === "REQUEST" ? (
                  "Request Password Reset"
                ) : (
                  "Update Password"
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <AnimatePresence initial={false}>
                {mode === "SIGNUP" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="space-y-3.5 overflow-hidden"
                  >
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#64748B]" />
                        <input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Enter your full name"
                          required={mode === "SIGNUP"}
                          className="w-full rounded-xl border border-white/10 bg-[#060910] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-[#475569] outline-none transition focus:border-[#1D76D2]"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    autoComplete="email"
                    required
                    className="w-full rounded-xl border border-white/10 bg-[#060910] py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-[#475569] outline-none transition focus:border-[#1D76D2]"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-medium text-[#CBD5E1]">Password</label>
                  {mode === "SIGNIN" && (
                    <button
                      type="button"
                      onClick={() => switchMode("FORGOT")}
                      className="text-xs font-medium text-[#68B2FF] hover:text-white cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#64748B]" />
                  <input
                    type={showPass ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === "SIGNUP" ? "Minimum 6 characters" : "Enter password"}
                    autoComplete={mode === "SIGNIN" ? "current-password" : "new-password"}
                    required
                    className="w-full rounded-xl border border-white/10 bg-[#060910] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-[#475569] outline-none transition focus:border-[#1D76D2]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-2.5 rounded p-0.5 text-[#64748B] hover:text-white cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === "SIGNUP" && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-[#CBD5E1]">
                      Confirm Password
                    </label>
                    {confirmPassword.length > 0 && (
                      <span
                        className={`font-mono-num text-[10px] font-bold ${
                          password === confirmPassword ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {password === confirmPassword ? "✓ Matches" : "✕ Mismatch"}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#64748B]" />
                    <input
                      type={showConfirmPass ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter same password"
                      autoComplete="new-password"
                      required={mode === "SIGNUP"}
                      className="w-full rounded-xl border border-white/10 bg-[#060910] py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-[#475569] outline-none transition focus:border-[#1D76D2]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPass((v) => !v)}
                      className="absolute right-3 top-2.5 rounded p-0.5 text-[#64748B] hover:text-white cursor-pointer"
                      aria-label="Toggle confirm password visibility"
                    >
                      {showConfirmPass ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/12 px-3 py-2.5 text-xs text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{error}</span>
                </motion.div>
              )}

              <motion.button
                type="submit"
                disabled={submitting}
                whileTap={{ scale: 0.985 }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0F5CA8] to-[#1D76D2] py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#0F5CA8]/25 transition hover:brightness-110 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>{mode === "SIGNIN" ? "Sign In" : "Create Account"}</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </motion.button>
            </form>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between px-1 text-xs text-[#64748B]">
          <span>Est. 2013 · Indore</span>
          <span>Coach Ubed R Khan</span>
        </div>
      </motion.div>

      {/* 3D Stadium Kick-Off Tunnel Transition */}
      <FootballTransitionOverlay
        visible={tunnelOpen}
        mode="LOGIN"
        userName={signedUser?.name}
        userRole={signedUser?.role}
      />
    </div>
  );
}

export default function SignInPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#04060B]">
          <Loader2 className="h-6 w-6 animate-spin text-[#1D76D2]" />
        </div>
      }
    >
      <SignInContent />
    </Suspense>
  );
}
