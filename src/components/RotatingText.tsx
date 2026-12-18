"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import "./RotatingText.css";

const segmenter =
  typeof Intl !== "undefined" && Intl.Segmenter
    ? new Intl.Segmenter("en", { granularity: "grapheme" })
    : null;

const splitIntoCharacters = (text: string) =>
  segmenter
    ? Array.from(segmenter.segment(text), (segment) => segment.segment)
    : Array.from(text);

export interface RotatingTextProps {
  texts: string[];
  rotationInterval?: number;
  staggerDuration?: number;
  splitBy?: "characters" | "words";
  mainClassName?: string;
  elementLevelClassName?: string;
}

export default function RotatingText({
  texts,
  rotationInterval = 2600,
  staggerDuration = 0.025,
  splitBy = "words",
  mainClassName = "",
  elementLevelClassName = "",
}: RotatingTextProps) {
  const [currentTextIndex, setCurrentTextIndex] = useState(0);
  const indexRef = useRef(0);
  const lastIndex = Math.max(texts.length - 1, 0);
  const activeIndex = Math.min(currentTextIndex, lastIndex);

  const elements = useMemo(() => {
    const currentText = texts[activeIndex] ?? "";
    if (splitBy === "characters") {
      const words = currentText.split(" ");
      return words.map((word, i) => ({
        characters: splitIntoCharacters(word),
        needsSpace: i !== words.length - 1,
      }));
    }
    return currentText.split(" ").map((word, i, arr) => ({
      characters: [word],
      needsSpace: i !== arr.length - 1,
    }));
  }, [texts, activeIndex, splitBy]);

  const next = useCallback(() => {
    const current = Math.min(indexRef.current, lastIndex);
    const nextIdx = current < lastIndex ? current + 1 : 0;
    indexRef.current = nextIdx;
    setCurrentTextIndex(nextIdx);
  }, [lastIndex]);

  useEffect(() => {
    if (texts.length <= 1) return;
    const id = setTimeout(next, rotationInterval);
    return () => clearTimeout(id);
  }, [next, rotationInterval, activeIndex, texts.length]);

  return (
    <MotionConfig reducedMotion="user">
      <span className={`text-rotate ${mainClassName}`.trim()}>
        <span className="text-rotate-sr-only">{texts[activeIndex]}</span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={activeIndex} className="text-rotate" aria-hidden="true">
            {elements.map((wordObj, wordIndex, array) => {
              const prevCount = array
                .slice(0, wordIndex)
                .reduce((sum, w) => sum + w.characters.length, 0);
              return (
                <span key={wordIndex} className="text-rotate-word">
                  {wordObj.characters.map((char, charIndex) => (
                    <motion.span
                      key={charIndex}
                      initial={{ y: "90%", opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      exit={{ y: "-100%", opacity: 0 }}
                      transition={{
                        type: "spring",
                        damping: 26,
                        stiffness: 320,
                        delay: (prevCount + charIndex) * staggerDuration,
                      }}
                      className={`text-rotate-element ${elementLevelClassName}`.trim()}
                    >
                      {char}
                    </motion.span>
                  ))}
                  {wordObj.needsSpace && <span className="text-rotate-space"> </span>}
                </span>
              );
            })}
          </motion.span>
        </AnimatePresence>
      </span>
    </MotionConfig>
  );
}
