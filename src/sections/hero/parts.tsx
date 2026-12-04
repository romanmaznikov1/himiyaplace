import type { Variants } from "motion/react";

import { blurFrom, blurTo } from "@/lib/motion";

/** Общие варианты интро: родитель переключает "off" → "on", дети берут задержку через custom. */
const EASE = [0.16, 1, 0.3, 1] as const;

export const riseIn: Variants = {
  off: { opacity: 0, y: 36, ...blurFrom(8) },
  on: (d: number = 0) => ({
    opacity: 1,
    y: 0,
    ...blurTo(),
    transition: { duration: 0.7, ease: EASE, delay: d },
    transitionEnd: { filter: "none" },
  }),
};

export const fadeIn: Variants = {
  off: { opacity: 0 },
  on: (d: number = 0) => ({ opacity: 1, transition: { duration: 0.4, delay: d } }),
};
