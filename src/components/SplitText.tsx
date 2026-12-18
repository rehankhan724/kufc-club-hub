"use client";

import React from "react";
import { motion } from "framer-motion";

export interface SplitTextProps {
  text: string;
  className?: string;
  delay?: number;
  duration?: number;
  tag?: "h1" | "h2" | "p" | "span";
}

/**
 * Crisp masked per-word/character rise reveal (zero blur, 60fps Framer Motion).
 */
export default function SplitText({
  text,
  className = "",
  delay = 0.035,
  duration = 0.42,
  tag = "h1",
}: SplitTextProps) {
  const words = text.split(" ");
  const Tag = tag;

  return (
    <Tag className={`inline-flex flex-wrap justify-center gap-x-[0.26em] ${className}`.trim()}>
      {words.map((word, wIdx) => (
        <span key={`${word}-${wIdx}`} className="inline-block overflow-hidden align-bottom">
          <motion.span
            key={text}
            initial={{ y: "100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{
              duration,
              delay: wIdx * delay,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="inline-block"
          >
            {word}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}
