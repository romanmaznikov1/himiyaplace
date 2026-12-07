import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Детерминированный ГПСЧ: одинаковый seed → одинаковые «рваные» края при каждом рендере. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const wrap = (min: number, max: number, v: number) => {
  const range = max - min;
  return ((((v - min) % range) + range) % range) + min;
};

/** 6000 → «6 000» с неразрывным пробелом, как принято в рублях. */
export const rub = (n: number) => `${n.toLocaleString("ru-RU").replace(/\s/g, " ")} ₽`;

/**
 * Мягкое световое пятно без filter: blur — радиальный градиент по готовому профилю: alphas — доля цвета
 * в процентах от центра к краю элемента через равные шаги. На iPhone Safari рисует filter: blur
 * программно, и каждая полная перерисовка страницы с ним стоит до секунды; градиент почти бесплатен.
 */
export const softGlow = (color: string, alphas: readonly number[]) =>
  `radial-gradient(closest-side, ${alphas
    .map((a, i) => `color-mix(in oklab, ${color} ${a}%, transparent) ${+((i / (alphas.length - 1)) * 100).toFixed(2)}%`)
    .join(", ")})`;
