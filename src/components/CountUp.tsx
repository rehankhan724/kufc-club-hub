"use client";

import React, { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";

export interface CountUpProps {
  to: number;
  from?: number;
  duration?: number;
  delay?: number;
  separator?: string;
  prefix?: string;
  suffix?: string;
  className?: string;
}

function formatNumber(val: number, separator: string): string {
  const rounded = Math.round(val);
  if (!separator) return String(rounded);
  return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/**
 * 60fps CountUp (React Bits / Framer Motion style, zero setState-in-effect).
 */
export default function CountUp({
  to,
  from = 0,
  duration = 0.75,
  delay = 0,
  separator = "",
  prefix = "",
  suffix = "",
  className = "",
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const prevValue = useRef<number | null>(null);
  const inView = useInView(ref, { once: true, margin: "0px" });
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || !inView) return;

    const startVal = prevValue.current === null ? from : prevValue.current;
    prevValue.current = to;

    if (reduce || startVal === to) {
      el.textContent = `${prefix}${formatNumber(to, separator)}${suffix}`;
      return;
    }

    el.textContent = `${prefix}${formatNumber(startVal, separator)}${suffix}`;

    const controls = animate(startVal, to, {
      duration,
      delay: startVal === from ? delay : 0,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        el.textContent = `${prefix}${formatNumber(latest, separator)}${suffix}`;
      },
      onComplete: () => {
        el.textContent = `${prefix}${formatNumber(to, separator)}${suffix}`;
      },
    });

    return () => controls.stop();
  }, [to, from, duration, delay, separator, prefix, suffix, inView, reduce]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`.trim()}>
      {prefix}
      {formatNumber(from, separator)}
      {suffix}
    </span>
  );
}
