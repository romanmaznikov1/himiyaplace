/**
 * Детали оформления блога, взятые из общего набора сайта (src/components/ui): иконки кнопок,
 * рваные края и шевроны. Страницы блога статические и без React, поэтому компоненты набора
 * один раз отрисовываются в строку при сборке — формы и контуры остаются теми же, что на главной.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ArrowIcon, PhoneIcon, PinIcon, TelegramIcon } from "../components/ui/sticker-button";
import { TornEdge, tornClipPath, tornClipPathPx, type TornEdgeProps } from "../components/ui/torn-edge";

export const ICONS = {
  telegram: renderToStaticMarkup(createElement(TelegramIcon)),
  phone: renderToStaticMarkup(createElement(PhoneIcon)),
  pin: renderToStaticMarkup(createElement(PinIcon)),
  arrow: renderToStaticMarkup(createElement(ArrowIcon)),
};

/** Ряд шевронов »»»» с бегущей подсветкой — как Chevrons на главной (ключевые кадры в blog.css). */
export const chevrons = (count = 6, bpm = 120) => {
  const beat = 60 / bpm;
  const one = (i: number) =>
    `<svg viewBox="0 0 12 20" style="animation-duration:${beat * count * 0.5}s;animation-delay:${(i * beat * 0.5).toFixed(2)}s"><path d="M1 1 L9 10 L1 19 H4.5 L12.5 10 L4.5 1 Z"/></svg>`;
  return `<span class="bl-chev" aria-hidden="true">${Array.from({ length: count }, (_, i) => one(i)).join("")}</span>`;
};

/** Рваный край TornEdge как фон: url("data:image/svg+xml,…"), растягивается на всю ширину блока. */
const edgeImage = (props: TornEdgeProps) => {
  const svg = renderToStaticMarkup(createElement(TornEdge, props))
    // у картинки-фона нет классов и стилей страницы: оставляем только контуры и viewBox
    .replace(/^<svg[^>]*?(viewBox="[^"]+")[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" $1 preserveAspectRatio="none">');
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/%20/g, " ").replace(/%2F/g, "/").replace(/%3D/g, "=").replace(/%3A/g, ":")}")`;
};

/**
 * Формы, которые считает набор сайта, — в CSS-переменные (дописываются к blog.css при сборке).
 * Цвета в картинке-крае заданы числами: внутри data-URI переменные страницы недоступны.
 */
export function blogShapes(): string {
  const vars: Record<string, string> = {
    // плашка «Пробное занятие» и синий лист под ней
    "--bl-torn-cta": tornClipPathPx(11, { x: 7, y: 11, stepsX: 44, stepsY: 14 }),
    "--bl-torn-sheet": tornClipPathPx(29, { x: 7, y: 11, stepsX: 44, stepsY: 14 }),
    // бумажка цитаты
    "--bl-torn-quote": tornClipPathPx(5, { x: 5, y: 8, stepsX: 36, stepsY: 10 }),
    // мазок под словом «Блог»
    "--bl-torn-stroke": tornClipPathPx(17, { x: 14, y: 9, stepsX: 30, stepsY: 8 }),
    // фото автора
    "--bl-torn-photo": tornClipPath(3, { top: true, right: true, bottom: true, left: true }, 2.2, 20),
    // верхний край подвала: ink-800, волокно приглушённое — на тёмном белая кромка читалась бы отдельной линией
    "--bl-edge-footer": edgeImage({ side: "top", color: "#0a1222", fiber: "#2b3f6b", seed: 83, height: 56, density: 78 }),
  };
  return `:root{${Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";")}}`;
}
