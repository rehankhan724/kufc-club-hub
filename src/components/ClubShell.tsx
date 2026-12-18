"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  Trophy,
  Film,
  ShieldCheck,
  UserCheck,
  LogOut,
  ExternalLink,
  KeyRound,
  X,
  Lock,
  Loader2,
  SlidersHorizontal,
  TrendingUp,
  Bell,
  Send,
  BellRing,
  Download,
  Pencil,
  CheckCircle2,
} from "lucide-react";
import { KufcCrest } from "./ClubCrest";
import { FootballTransitionOverlay } from "./FootballTransitionOverlay";
import { useApp } from "./AppContext";
import { triggerHaptic } from "@/lib/haptics";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer;
}

interface CoachAlertItem {
  id: string;
  notification_id: string;
  notification_title: string;
  user_id: string;
  user_name: string;
  player_grade: string;
  reply: "COMING" | "CANT_JOIN" | "NOT_CONFIRM";
  coach_seen: number;
  updated_at: string;
}

interface ClubNotificationItem {
  id: string;
  club_status: "OPEN" | "CLOSED" | "INFO";
  title: string;
  message: string;
  session_time: string;
  notes_json: string;
  requires_reply: number;
  sender: string;
  created_at: string;
  myReply: "COMING" | "CANT_JOIN" | "NOT_CONFIRM" | null;
  comingCount: number;
  cantJoinCount: number;
  notConfirmCount: number;
}

let trackedUserId: string | null = null;
const seenNotifIds = new Set<string>();
let notifPrimed = false;
const seenAlertIds = new Set<string>();
let alertPrimed = false;

export function ClubShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, authLoading, signOut, showToast } = useApp();

  const [showPassModal, setShowPassModal] = useState(false);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [notifications, setNotifications] = useState<ClubNotificationItem[]>([]);
  const [coachAlerts, setCoachAlerts] = useState<CoachAlertItem[]>([]);
  const [pendingNotifCount, setPendingNotifCount] = useState(0);
  const [showAnswered, setShowAnswered] = useState(false);
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [signingOutAnim, setSigningOutAnim] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passError, setPassError] = useState("");

  // PWA Install + Hybrid Lock-Screen Push & Live Device Notification state
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pushSupported, setPushSupported] = useState(true);
  const [pushChecked, setPushChecked] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushMode, setPushMode] = useState<"none" | "push" | "local">("none");
  const [pushPermission, setPushPermission] = useState<"default" | "granted" | "denied">("default");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushBannerDismissed, setPushBannerDismissed] = useState(false);

  const showDeviceNotification = async (title: string, body: string, tag = "kufc-alert") => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    try {
      if ("serviceWorker" in navigator) {
        const reg =
          (await navigator.serviceWorker.getRegistration("/")) ??
          (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
        await navigator.serviceWorker.ready;
        await reg.showNotification(title, {
          body,
          icon: "/logos/kufc-icon-192.png",
          badge: "/logos/kufc-icon-192.png",
          tag,
          renotify: true,
          vibrate: [140, 60, 140],
          data: { url: "/" },
        } as NotificationOptions);
        return;
      }
      new Notification(title, { body, icon: "/logos/kufc-icon-192.png" });
    } catch {
      // Fallback safely if OS suppresses foreground notification
    }
  };

  const syncSubscriptionToServer = async (sub: PushSubscription) => {
    const json = sub.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return false;
    const res = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      }),
    });
    return res.ok;
  };

  useEffect(() => {
    if (typeof window === "undefined") return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    const canNotify = window.isSecureContext && "Notification" in window;
    const canSw = "serviceWorker" in navigator;
    const canPush = canNotify && canSw && "PushManager" in window;

    const timer = setTimeout(async () => {
      setPushSupported(canNotify);
      if (!canNotify) {
        setPushChecked(true);
        return;
      }

      setPushPermission(Notification.permission);
      if (canSw) {
        try {
          const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
          if (canPush) {
            const existing = await reg.pushManager.getSubscription();
            if (existing && Notification.permission === "granted") {
              setPushEnabled(true);
              setPushMode("push");
              if (user) {
                await syncSubscriptionToServer(existing);
              }
              setPushChecked(true);
              return;
            }
          }
        } catch {
          // Service worker optional for local fallback notifications
        }
      }

      if (
        Notification.permission === "granted" &&
        window.localStorage.getItem("kufc_local_alerts") === "1"
      ) {
        setPushEnabled(true);
        setPushMode("local");
      }
      setPushChecked(true);
    }, 0);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, [user]);

  const handleEnablePush = async () => {
    if (!pushSupported) {
      showToast("Error: Open via HTTPS or localhost for phone alerts");
      return;
    }
    setPushBusy(true);
    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);
      if (permission !== "granted") {
        showToast("Allow notifications in browser Site Settings");
        return;
      }

      if ("serviceWorker" in navigator && "PushManager" in window) {
        try {
          const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
          await navigator.serviceWorker.ready;

          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            const keyRes = await fetch("/api/push/subscribe", { cache: "no-store" });
            if (keyRes.ok) {
              const { publicKey } = (await keyRes.json()) as { publicKey: string };
              if (publicKey) {
                const appKey = urlBase64ToUint8Array(publicKey);
                try {
                  sub = await reg.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: appKey,
                  });
                } catch (subErr) {
                  if (subErr instanceof DOMException && subErr.name === "InvalidStateError") {
                    const oldSub = await reg.pushManager.getSubscription();
                    if (oldSub) await oldSub.unsubscribe();
                    sub = await reg.pushManager.subscribe({
                      userVisibleOnly: true,
                      applicationServerKey: appKey,
                    });
                  } else {
                    throw subErr;
                  }
                }
              }
            }
          }

          if (sub) {
            const ok = await syncSubscriptionToServer(sub);
            if (ok) {
              window.localStorage.removeItem("kufc_local_alerts");
              setPushEnabled(true);
              setPushMode("push");
              await showDeviceNotification(
                "KUFC Lock-Screen Alerts Active",
                "You will receive instant Coach & Club notifications here!"
              );
              showToast("Phone lock-screen alerts enabled!");
              return;
            }
          }
        } catch {
          // Google FCM Push blocked on browser/network -> activate instant local device alerts cleanly
        }
      }

      window.localStorage.setItem("kufc_local_alerts", "1");
      setPushEnabled(true);
      setPushMode("local");
      await showDeviceNotification(
        "KUFC Phone Alerts Active",
        "Live phone notifications & sound alerts are enabled on this device!"
      );
      showToast("Phone alerts enabled!");
    } catch {
      showToast("Allow notifications in browser Site Settings");
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    try {
      if (pushMode === "push") {
        const res = await fetch("/api/push/subscribe", { method: "PUT" });
        if (res.ok) {
          showToast("Test notification sent to your phone!");
          return;
        }
      }
      await showDeviceNotification(
        "KUFC Test Alert",
        `Hey ${user?.name || "Member"}, notifications are working smoothly on your device!`,
        "kufc-test-alert"
      );
      showToast("Test notification popped on your device!");
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    try {
      window.localStorage.removeItem("kufc_local_alerts");
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await fetch("/api/push/subscribe", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
      }
      setPushEnabled(false);
      setPushMode("none");
      showToast("Phone alerts turned off");
    } finally {
      setPushBusy(false);
    }
  };

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === "accepted") {
      setInstallPrompt(null);
      showToast("KUFC App installed!");
    }
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        const nextNotifs = (json.notifications || []) as ClubNotificationItem[];
        const nextAlerts = (json.coachAlerts || []) as CoachAlertItem[];

        if (trackedUserId !== (user?.id ?? null)) {
          trackedUserId = user?.id ?? null;
          seenNotifIds.clear();
          seenAlertIds.clear();
          notifPrimed = false;
          alertPrimed = false;
        }
        const localAlertsOn =
          typeof window !== "undefined" &&
          window.localStorage.getItem("kufc_local_alerts") === "1";

        if (!notifPrimed) {
          notifPrimed = true;
          for (const n of nextNotifs) seenNotifIds.add(n.id);
        } else {
          for (const n of nextNotifs) {
            if (!seenNotifIds.has(n.id)) {
              seenNotifIds.add(n.id);
              if (localAlertsOn) {
                triggerHaptic("success");
                void showDeviceNotification(
                  `KUFC ${n.club_status}: ${n.title}`,
                  n.session_time ? `${n.session_time} — ${n.message}` : n.message,
                  `kufc-notice-${n.id}`
                );
              }
            }
          }
        }

        if (!alertPrimed) {
          alertPrimed = true;
          for (const a of nextAlerts) seenAlertIds.add(a.id);
        } else if (role === "COACH") {
          for (const a of nextAlerts) {
            if (!seenAlertIds.has(a.id) && a.coach_seen === 0) {
              seenAlertIds.add(a.id);
              if (localAlertsOn) {
                triggerHaptic("success");
                const replyTxt =
                  a.reply === "COMING"
                    ? "I'm Coming"
                    : a.reply === "CANT_JOIN"
                    ? "Can't Join"
                    : "Not Confirm";
                void showDeviceNotification(
                  `${a.user_name} (Grade ${a.player_grade})`,
                  `Submitted "${replyTxt}" for ${a.notification_title}`,
                  `kufc-reply-${a.id}`
                );
              }
            }
          }
        }

        setNotifications(nextNotifs);
        setCoachAlerts(nextAlerts);
        setPendingNotifCount(json.pendingCount || 0);
      }
    } catch {
      // ignore network blips
    }
  };

  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => {
      void fetchNotifications();
    }, 0);
    const interval = setInterval(() => {
      void fetchNotifications();
    }, 12000);
    const onFocus = () => {
      void fetchNotifications();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleReplyNotification = async (
    notificationId: string,
    reply: "COMING" | "CANT_JOIN" | "NOT_CONFIRM"
  ) => {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notification_id: notificationId, reply }),
    });
    if (res.ok) {
      setEditingReplyId(null);
      showToast(
        reply === "COMING"
          ? "Sent: I'm Coming"
          : reply === "CANT_JOIN"
          ? "Sent: Can't Join"
          : "Sent: Not Confirm"
      );
      await fetchNotifications();
    }
  };

  const handleCloseNotifModal = async () => {
    setShowNotifModal(false);
    setEditingReplyId(null);
    if (role === "COACH" && pendingNotifCount > 0) {
      setPendingNotifCount(0);
      setCoachAlerts((prev) => prev.map((a) => ({ ...a, coach_seen: 1 })));
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "MARK_COACH_SEEN" }),
      }).catch(() => {});
    }
  };

  useEffect(() => {
    if (!showNotifModal && !showPassModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showNotifModal) void handleCloseNotifModal();
        if (showPassModal) setShowPassModal(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showNotifModal, showPassModal]);

  // Auth Gate: require Sign In before entering any page other than /signin
  useEffect(() => {
    if (!authLoading && !user && pathname !== "/signin") {
      router.replace("/signin");
    }
  }, [authLoading, user, pathname, router]);

  if (signingOutAnim) {
    return <FootballTransitionOverlay visible mode="LOGOUT" />;
  }

  if (pathname === "/signin") {
    return <>{children}</>;
  }

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#070A0F]">
        <Loader2 className="h-6 w-6 animate-spin text-[#F2B705]" />
      </div>
    );
  }

  const navItems = [
    { href: "/", label: "Home", shortLabel: "Home", icon: LayoutDashboard, locked: false },
    role === "COACH"
      ? {
          href: "/coach",
          label: "Coach Studio",
          shortLabel: "Coach",
          icon: SlidersHorizontal,
          locked: false,
        }
      : {
          href: "/player",
          label: "My Progress & Fees",
          shortLabel: "Progress",
          icon: TrendingUp,
          locked: false,
        },
    { href: "/players", label: "Players", shortLabel: "Players", icon: UserCheck, locked: false },
    { href: "/squad", label: "Squad & Promotions", shortLabel: "Squad", icon: Users, locked: true },
    {
      href: "/tournaments",
      label: "Tournaments & Tours",
      shortLabel: "Tours",
      icon: Trophy,
      locked: true,
    },
    { href: "/media", label: "Media & History", shortLabel: "Media", icon: Film, locked: true },
  ];

  const handleSignOut = () => {
    setSigningOutAnim(true);
    setTimeout(async () => {
      await signOut();
      setSigningOutAnim(false);
      router.push("/signin");
    }, 650);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError("");
    const res = await fetch("/api/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPassError(data.error || "Unable to update password");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setShowPassModal(false);
    showToast("Password updated");
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#090C11] text-[#F8FAFC] pitch-grid-bg">
      <div className="pointer-events-none fixed inset-x-0 top-0 z-0 h-72 stadium-glow" />

      {/* Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-68 flex-col border-r border-white/[0.08] bg-[#0B0F17] md:flex">
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-5">
          <KufcCrest size={42} className="shrink-0" />
          <div className="min-w-0">
            <span className="font-display text-xl font-extrabold tracking-wide text-white">
              KUFC
            </span>
            <p className="truncate text-[11px] font-medium text-[#8B98AD]">
              Khajrana United FC
            </p>
            <span className="mt-1 inline-block rounded bg-[#F2B705]/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#F2B705]">
              ESTD 2013
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-5">
          {navItems.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  active
                    ? "border border-[#F2B705]/35 bg-[#161D2B] text-white shadow-[inset_3px_0_0_#F2B705]"
                    : item.locked
                    ? "border border-transparent text-[#64748B] hover:bg-white/[0.03] hover:text-[#94A3B8]"
                    : "border border-transparent text-[#8B98AD] hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4.5 w-4.5 transition-colors ${
                      active ? "text-[#F2B705]" : "text-[#64748B] group-hover:text-white"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.locked && (
                  <span className="inline-flex items-center gap-1 rounded bg-white/[0.05] px-1.5 py-0.5 text-[9px] font-bold text-[#8B98AD]">
                    <Lock className="h-2.5 w-2.5" /> Soon
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/[0.08] p-4">
          <div className="rounded-xl border border-white/[0.07] bg-[#0E1522] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#F2B705]">
              Coach Ubed R Khan
            </p>
            <p className="text-[11px] text-[#8B98AD]">Official AIFF · Indore</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <a
                href="https://www.instagram.com/ubedrkhan/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-1 text-[10px] font-medium text-[#CBD5E1] hover:bg-[#161D2B] hover:text-[#F2B705]"
              >
                @ubedrkhan <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Shell */}
      <div className="relative z-10 flex min-h-screen w-full min-w-0 flex-col md:pl-68">
        <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#090C11]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-2.5 md:px-7 md:py-3">
            <div className="flex shrink-0 items-center gap-2 md:hidden">
              <KufcCrest size={28} />
              <p className="whitespace-nowrap font-display text-base font-extrabold tracking-wide text-[#F8FAFC]">
                KUFC
              </p>
            </div>

            <div className="hidden items-center gap-2 md:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#10151F] px-3 py-1 text-xs font-semibold text-[#CBD5E1]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F2B705]" />
                United by Passion. Driven by Legacy.
              </span>
            </div>

            {/* Signed-In User + Notifications + Password + Sign Out */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <div className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-[#10151F] px-2.5 py-1.5 sm:flex">
                {role === "COACH" ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#F2B705]" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5 text-[#F2B705]" />
                )}
                <span className="max-w-28 truncate text-xs font-bold text-[#F8FAFC] lg:max-w-none">
                  {user.name}
                </span>
                <span className="rounded bg-[#F2B705] px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-[#090C11]">
                  {role}
                </span>
              </div>
              <button
                onClick={() => {
                  setShowNotifModal(true);
                  void fetchNotifications();
                }}
                title="Notifications"
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/12 bg-[#10151F] text-[#CBD5E1] hover:border-[#F2B705]/40 hover:text-white cursor-pointer sm:w-auto sm:px-2.5"
              >
                <Bell className="h-3.5 w-3.5" />
                {pendingNotifCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F2B705] px-1 font-mono-num text-[9px] font-extrabold text-[#090C11]">
                    {pendingNotifCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setShowPassModal(true)}
                title="Change or Reset Password"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/12 bg-[#10151F] text-xs font-semibold text-[#CBD5E1] hover:border-[#F2B705]/40 hover:text-white cursor-pointer sm:w-auto sm:px-2.5"
              >
                <KeyRound className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={handleSignOut}
                title="Sign Out"
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/12 bg-[#10151F] px-2.5 text-[11px] font-bold text-[#CBD5E1] transition hover:border-red-500/45 hover:text-red-300 cursor-pointer sm:px-3 sm:text-xs"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-3.5 pb-24 pt-4 sm:px-5 md:px-7 md:pb-10 md:pt-6">
          {pushChecked && pushSupported && !pushEnabled && pushPermission === "default" && !pushBannerDismissed && (
            <div className="mb-3.5 flex items-center justify-between gap-2 rounded-2xl border border-[#F2B705]/30 bg-[#10151F] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <BellRing className="h-4 w-4 shrink-0 text-[#F2B705]" />
                <p className="truncate text-xs font-semibold text-[#F8FAFC]">
                  Enable Phone Notifications for Coach alerts
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={handleEnablePush}
                  className="rounded-lg bg-[#F2B705] px-2.5 py-1 text-[11px] font-extrabold text-[#090C11] hover:bg-[#FFD147] cursor-pointer"
                >
                  {pushBusy ? "..." : "Allow"}
                </button>
                <button
                  type="button"
                  onClick={() => setPushBannerDismissed(true)}
                  aria-label="Dismiss notification prompt"
                  className="rounded-lg p-1 text-[#8E9BAE] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
          <div>{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.09] bg-[#090C11] px-1.5 pb-safe pt-1.5 md:hidden">
        <div className="grid grid-cols-6 gap-0.5">
          {navItems.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center rounded-xl py-1.5 text-[9.5px] font-semibold transition-colors ${
                  active ? "text-[#F2B705]" : item.locked ? "text-[#64748B]" : "text-[#8E9BAE]"
                }`}
              >
                <div className="relative mb-0.5 flex h-7 w-9 items-center justify-center rounded-lg">
                  {active && (
                    <motion.span
                      layoutId="mobileNavActiveBg"
                      transition={{ type: "spring", stiffness: 460, damping: 32 }}
                      className="absolute inset-0 rounded-lg border border-[#F2B705]/35 bg-[#161D2B]"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4" />
                  {item.locked && (
                    <Lock className="absolute -right-0.5 -top-0.5 z-10 h-2.5 w-2.5 text-[#F2B705]" />
                  )}
                </div>
                <span className="relative z-10 truncate">{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Change Password / Forgot Password Modal */}
      {showPassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <form
            onSubmit={handleChangePassword}
            className="w-full max-w-sm space-y-3.5 rounded-2xl border border-white/10 bg-[#0B1019] p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Account Security</h3>
              <button
                type="button"
                onClick={() => setShowPassModal(false)}
                className="text-[#8B98AD] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current Password"
              required
              className="w-full rounded-xl border border-white/10 bg-[#070A0F] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#F2B705]/60"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 6 chars)"
              required
              className="w-full rounded-xl border border-white/10 bg-[#070A0F] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#F2B705]/60"
            />
            {passError && <p className="text-xs text-red-400">{passError}</p>}
            <div className="flex items-center justify-between pt-1">
              <Link
                href="/signin?mode=forgot"
                onClick={() => setShowPassModal(false)}
                className="text-xs font-medium text-[#F2B705] hover:underline"
              >
                Forgot password?
              </Link>
              <button
                type="submit"
                className="cursor-pointer rounded-xl bg-[#F2B705] px-4 py-2 text-xs font-extrabold text-[#090C11] hover:bg-[#FFD147]"
              >
                Update
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Notifications & Quick Player Reply Modal */}
      {showNotifModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 sm:items-center sm:p-4">
          <div className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-white/10 bg-[#0B1019] p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4.5 w-4.5 text-[#F2B705]" />
                <h3 className="font-display text-xl font-bold uppercase text-white">
                  Club Notifications
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close notifications"
                onClick={() => void handleCloseNotifModal()}
                className="rounded-lg bg-white/5 p-1.5 text-[#8B98AD] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Phone Lock-Screen Push & Install App Bar */}
            <div className="mt-3.5 space-y-2 rounded-2xl border border-white/[0.08] bg-[#10151F] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <BellRing className="h-4 w-4 shrink-0 text-[#F2B705]" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white">Phone Alerts</p>
                    <p className="truncate text-[10px] text-[#8E9BAE]">
                      {!pushSupported
                        ? "Requires HTTPS or localhost"
                        : pushPermission === "denied"
                        ? "Blocked in browser settings"
                        : pushEnabled
                        ? pushMode === "push"
                          ? "Active · Lock-screen alerts ON"
                          : "Active · Live phone alerts ON"
                        : "Get notified when Coach sends/schedules"}
                    </p>
                  </div>
                </div>

                {pushSupported && pushPermission !== "denied" && (
                  pushEnabled ? (
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={handleTestPush}
                        className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                      >
                        Test
                      </button>
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={handleDisablePush}
                        className="rounded-lg border border-white/10 bg-[#161D2B] px-2 py-1 text-[10px] font-semibold text-[#8E9BAE] hover:text-white cursor-pointer"
                      >
                        Mute
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={handleEnablePush}
                      className="shrink-0 rounded-lg bg-[#F2B705] px-3 py-1.5 text-[10px] font-extrabold text-[#090C11] hover:bg-[#FFD147] cursor-pointer"
                    >
                      {pushBusy ? "..." : "Enable"}
                    </button>
                  )
                )}
              </div>

              {installPrompt && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#161D2B] py-2 text-[11px] font-bold text-[#F8FAFC] hover:border-[#F2B705]/45 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-[#F2B705]" /> Download KUFC App
                </button>
              )}
            </div>

            {/* COACH VIEW: Player Decision Notifications Feed */}
            {role === "COACH" && (
              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#F2B705]">
                    Player Responses ({coachAlerts.length})
                  </p>
                  {pendingNotifCount > 0 && (
                    <span className="rounded-full bg-[#F2B705]/20 px-2 py-0.5 font-mono-num text-[9px] font-bold text-[#F2B705]">
                      {pendingNotifCount} New
                    </span>
                  )}
                </div>

                {coachAlerts.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-white/10 bg-[#070A0F] py-5 text-center text-xs text-[#64748B]">
                    No player responses yet.
                  </p>
                ) : (
                  coachAlerts.map((a) => {
                    const replyLabel =
                      a.reply === "COMING"
                        ? "I'm Coming"
                        : a.reply === "CANT_JOIN"
                        ? "Can't Join"
                        : "Not Confirm";
                    const badgeCls =
                      a.reply === "COMING"
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                        : a.reply === "CANT_JOIN"
                        ? "bg-red-500/20 text-red-300 border-red-500/30"
                        : "bg-[#F2B705]/15 text-[#F2B705] border-[#F2B705]/30";

                    return (
                      <div
                        key={a.id}
                        className={`rounded-2xl border p-3.5 ${
                          a.coach_seen === 0
                            ? "border-[#F2B705]/45 bg-[#121622]"
                            : "border-white/[0.08] bg-[#070A0F]"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-extrabold text-white">
                              {a.user_name}
                            </span>
                            <span className="rounded border border-white/10 bg-[#161D2B] px-1.5 py-0.5 font-mono-num text-[9px] font-bold text-[#F2B705]">
                              {a.player_grade ? `Grade ${a.player_grade}` : "Player"}
                            </span>
                            {a.coach_seen === 0 && (
                              <span className="h-1.5 w-1.5 rounded-full bg-[#F2B705]" />
                            )}
                          </div>
                          <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                            {replyLabel}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                          <span className="font-semibold text-white">{a.user_name}</span>
                          {a.player_grade ? ` (Grade ${a.player_grade})` : ""} submitted{" "}
                          <span className="font-bold text-white">&ldquo;{replyLabel}&rdquo;</span> for{" "}
                          <span className="font-semibold text-[#F2B705]">
                            {a.notification_title}
                          </span>
                          .
                        </p>
                        <p className="mt-1 font-mono-num text-[10px] text-[#64748B]">
                          {new Date(a.updated_at).toLocaleString()}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* PLAYER VIEW: Pending Notifications (disappear after reply) + Edit Replies */}
            {role !== "COACH" && (() => {
              const pendingList = notifications.filter(
                (n) => !(n.requires_reply === 1 && n.myReply)
              );
              const answeredList = notifications.filter(
                (n) => n.requires_reply === 1 && Boolean(n.myReply)
              );

              const renderReplyMeta = (reply: "COMING" | "CANT_JOIN" | "NOT_CONFIRM") =>
                reply === "COMING"
                  ? { label: "I'm Coming", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-500/35" }
                  : reply === "CANT_JOIN"
                  ? { label: "Can't Join", cls: "bg-red-500/20 text-red-300 border-red-500/35" }
                  : { label: "Not Confirm", cls: "bg-[#F2B705]/15 text-[#F2B705] border-[#F2B705]/35" };

              return (
                <div className="mt-4 space-y-3">
                  {pendingList.length === 0 ? (
                    <div className="rounded-2xl border border-white/[0.08] bg-[#070A0F] py-6 text-center">
                      <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-400" />
                      <p className="mt-2 text-xs font-bold text-white">All Caught Up</p>
                      <p className="mt-0.5 text-[11px] text-[#8E9BAE]">
                        {answeredList.length > 0
                          ? "Your decision was sent to Coach."
                          : "No pending notifications right now."}
                      </p>
                    </div>
                  ) : (
                    pendingList.map((n) => {
                      let notes: string[] = [];
                      try {
                        notes = JSON.parse(n.notes_json || "[]");
                      } catch {
                        notes = [];
                      }
                      return (
                        <div
                          key={n.id}
                          className="rounded-2xl border border-white/[0.09] bg-[#070A0F] p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono-num text-[9px] font-bold ${
                                  n.club_status === "OPEN"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : n.club_status === "CLOSED"
                                    ? "bg-red-500/20 text-red-300"
                                    : "bg-[#F2B705]/15 text-[#F2B705]"
                                }`}
                              >
                                {n.club_status || "INFO"}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#F2B705]">
                                {n.sender}
                              </span>
                            </div>
                            <span className="font-mono-num text-[10px] text-[#64748B]">
                              {n.created_at.slice(0, 10)}
                            </span>
                          </div>
                          <h4 className="mt-1.5 font-display text-lg font-bold text-white">
                            {n.title}
                          </h4>
                          {n.session_time && (
                            <p className="font-mono-num text-[11px] font-bold text-[#F2B705]">
                              TIME: {n.session_time}
                            </p>
                          )}
                          {n.message && (
                            <p className="mt-1 text-xs text-[#CBD5E1]">{n.message}</p>
                          )}
                          {notes.length > 0 && (
                            <ul className="mt-2 space-y-0.5 text-[11px] text-[#94A3B8]">
                              {notes.map((item, i) => (
                                <li key={i}>• {item}</li>
                              ))}
                            </ul>
                          )}

                          {n.requires_reply === 1 && (
                            <div className="mt-3 grid grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleReplyNotification(n.id, "COMING")}
                                className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 py-2 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500 hover:text-[#070A0F] cursor-pointer"
                              >
                                I&apos;m Coming
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReplyNotification(n.id, "CANT_JOIN")}
                                className="rounded-xl border border-red-500/35 bg-red-500/10 py-2 text-[11px] font-bold text-red-300 transition hover:bg-red-500 hover:text-white cursor-pointer"
                              >
                                Can&apos;t Join
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReplyNotification(n.id, "NOT_CONFIRM")}
                                className="rounded-xl border border-[#F2B705]/35 bg-[#F2B705]/10 py-2 text-[11px] font-bold text-[#F2B705] transition hover:bg-[#F2B705] hover:text-[#070A0F] cursor-pointer"
                              >
                                Not Confirm
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}

                  {/* Answered Decisions Drawer with Edit Button */}
                  {answeredList.length > 0 && (
                    <div className="space-y-2 border-t border-white/10 pt-3">
                      <button
                        type="button"
                        onClick={() => setShowAnswered((v) => !v)}
                        className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-[#10151F] px-3.5 py-2 text-xs font-bold text-[#CBD5E1] hover:border-[#F2B705]/40 cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Pencil className="h-3.5 w-3.5 text-[#F2B705]" />
                          My Sent Replies ({answeredList.length})
                        </span>
                        <span className="font-mono-num text-[10px] text-[#F2B705]">
                          {showAnswered ? "Hide" : "Edit Decision"}
                        </span>
                      </button>

                      {showAnswered &&
                        answeredList.map((n) => {
                          const meta = renderReplyMeta(n.myReply!);
                          const isEditing = editingReplyId === n.id;
                          return (
                            <div
                              key={`ans-${n.id}`}
                              className="rounded-2xl border border-white/[0.08] bg-[#070A0F] p-3.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-bold text-white">
                                    {n.title}
                                  </p>
                                  {n.session_time && (
                                    <p className="font-mono-num text-[10px] text-[#8E9BAE]">
                                      {n.session_time}
                                    </p>
                                  )}
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <span
                                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${meta.cls}`}
                                  >
                                    {meta.label}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingReplyId(isEditing ? null : n.id)
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#161D2B] px-2 py-1 text-[10px] font-bold text-[#F8FAFC] hover:border-[#F2B705]/45 cursor-pointer"
                                  >
                                    <Pencil className="h-2.5 w-2.5 text-[#F2B705]" />
                                    {isEditing ? "Close" : "Edit"}
                                  </button>
                                </div>
                              </div>

                              {isEditing && (
                                <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-white/[0.06] pt-2.5">
                                  <button
                                    type="button"
                                    onClick={() => handleReplyNotification(n.id, "COMING")}
                                    className={`rounded-xl py-1.5 text-[11px] font-bold transition cursor-pointer ${
                                      n.myReply === "COMING"
                                        ? "bg-emerald-500 text-[#070A0F]"
                                        : "border border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                                    }`}
                                  >
                                    I&apos;m Coming
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReplyNotification(n.id, "CANT_JOIN")}
                                    className={`rounded-xl py-1.5 text-[11px] font-bold transition cursor-pointer ${
                                      n.myReply === "CANT_JOIN"
                                        ? "bg-red-500 text-white"
                                        : "border border-red-500/35 bg-red-500/10 text-red-300"
                                    }`}
                                  >
                                    Can&apos;t Join
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReplyNotification(n.id, "NOT_CONFIRM")}
                                    className={`rounded-xl py-1.5 text-[11px] font-bold transition cursor-pointer ${
                                      n.myReply === "NOT_CONFIRM"
                                        ? "bg-[#F2B705] text-[#070A0F]"
                                        : "border border-[#F2B705]/35 bg-[#F2B705]/10 text-[#F2B705]"
                                    }`}
                                  >
                                    Not Confirm
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              );
            })()}

            {role === "COACH" && (
              <Link
                href="/coach"
                onClick={() => setShowNotifModal(false)}
                className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#F2B705] py-2.5 text-xs font-extrabold text-[#090C11] hover:bg-[#FFD147]"
              >
                <Send className="h-3.5 w-3.5" /> Send New Notification
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Full-Time Sign Out Transition */}
      <FootballTransitionOverlay visible={signingOutAnim} mode="LOGOUT" />
    </div>
  );
}
