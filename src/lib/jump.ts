import type { MouseEvent } from "react";

import { focusSection, scrollToId } from "@/hooks/useLenis";

/**
 * Якорь внутри страницы: плавный скролл Lenis, а при активации с клавиатуры (Enter → detail === 0)
 * фокус переезжает к цели, чтобы следующий Tab продолжил уже оттуда (как Nav.goTo).
 * Один на «Контакты», «Локацию» и футер; рамку фокуса на самой секции гасит [data-nav-target].
 */
export function jumpTo(e: MouseEvent<HTMLElement>, id: string) {
  e.preventDefault();
  scrollToId(id);
  if (e.detail === 0) focusSection(id);
}
