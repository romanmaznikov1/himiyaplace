/**
 * Блокировка прокрутки на время меню/прелоадера/модалки: Lenis останавливаем, а нативный скролл
 * (reduced-motion, тач) режем через overflow на <html>. Возвращает функцию разблокировки.
 *
 * Замки считаются: страница отпускается, когда снят последний. Пока каждый запоминал «прежний»
 * overflow сам, наложение двух замков (модалка поверх ещё не снятого) могло при неудачном порядке
 * снятия оставить страницу без прокрутки насовсем или отпустить её под открытой модалкой.
 *
 * gutter — занять место пропавшей полосы прокрутки отступом справа (модалка на десктопе:
 * страница видна за подложкой и не должна прыгать вбок).
 */
let locks = 0;
let prevOverflow = "";
let prevPad = "";

export function lockScroll({ gutter = false }: { gutter?: boolean } = {}) {
  const html = document.documentElement;
  if (locks++ === 0) {
    prevOverflow = html.style.overflow;
    prevPad = html.style.paddingRight;
    const sbw = window.innerWidth - html.clientWidth;
    html.style.overflow = "hidden";
    if (gutter && sbw > 0) html.style.paddingRight = `${sbw}px`;
  }
  window.__lenis?.stop();

  // Lenis может появиться чуть позже (App создаёт его в эффекте) — подождём пару кадров
  let raf = 0;
  let tries = 0;
  if (!window.__lenis) {
    const wait = () => {
      if (window.__lenis) window.__lenis.stop();
      else if (++tries < 30) raf = requestAnimationFrame(wait);
    };
    raf = requestAnimationFrame(wait);
  }

  let done = false;
  return () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    if (--locks > 0) return;
    html.style.overflow = prevOverflow;
    html.style.paddingRight = prevPad;
    window.__lenis?.start();
  };
}
