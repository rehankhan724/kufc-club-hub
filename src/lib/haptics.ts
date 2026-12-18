"use client";

export type HapticStyle = "tap" | "medium" | "success" | "error";

const PATTERNS: Record<HapticStyle, number | number[]> = {
  tap: 12,
  medium: 20,
  success: [14, 24, 18],
  error: [28, 32, 28],
};

/**
 * Triggers native mobile haptic vibration via the Web Vibration API.
 * Safe no-op on desktop browsers or devices without vibration hardware.
 */
export function triggerHaptic(style: HapticStyle = "tap") {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  const nav = navigator as Navigator & {
    userActivation?: { hasBeenActive?: boolean; isActive?: boolean };
  };
  if (nav.userActivation && !nav.userActivation.hasBeenActive && !nav.userActivation.isActive) {
    return;
  }
  try {
    navigator.vibrate(PATTERNS[style]);
  } catch {
    // Ignore blocked/unsupported vibration calls
  }
}
