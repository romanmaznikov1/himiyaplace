import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from "motion/react";

import { TornEdge } from "@/components/ui/torn-edge";
import { MEDIA } from "@/lib/content";
import { markReady, rememberPreloaderShown } from "@/lib/ready";

import { lockScroll } from "./nav/scroll-lock";

/**
 * Прелоадер (один раз за сессию, ≈ 3.5 с, клик/клавиша — пропустить).
 * Чернильный экран со строками развёртки, как у старого монитора: логотип «Химии» включается, как кинескоп,
 * и наливается краской снизу по мере счёта — сначала подтёки, потом буквы; под ним — маленькие проценты.
 * На 100 логотип проявляется целиком, постер срывается вверх рваным краем, за ним — токсичный слой,
 * а под ними уже играет интро hero.
 */
const TEAR = [0.76, 0, 0.24, 1] as const;
const LAG_S = 0.08;

/*
 * Прелоадер стартует, когда JS уже загружен, — загрузку он не прячет, а только откладывает hero (LCP).
 * Счёт идёт не спеша, «рывками», как настоящая загрузка: логотип успевает налиться и на 100% постоять
 * целиком перед срывом. На телефоне чуть короче; при «Экономии трафика» и на медленной сети не показываем вовсе.
 */
type Conn = { saveData?: boolean; effectiveType?: string };
const conn = () => (navigator as Navigator & { connection?: Conn }).connection;
const slowNet = () => {
  const c = conn();
  return !!c && (c.saveData === true || ["slow-2g", "2g", "3g"].includes(c.effectiveType ?? ""));
};
const PHONE = "(max-width: 767px), (max-height: 500px)";
const TIMING = {
  desktop: { count: 2.4, hold: 700, tear: 0.62 },
  phone: { count: 2.2, hold: 600, tear: 0.55 },
};

/** Не показывать: сразу отпускаем hero, ничего не рисуем. */
function Skip() {
  useLayoutEffect(() => {
    rememberPreloaderShown();
    markReady();
  }, []);
  return null;
}

export default function Preloader() {
  const [skip] = useState(slowNet);
  return skip ? <Skip /> : <PreloaderScreen />;
}

function PreloaderScreen() {
  const reduce = useReducedMotion();
  const [{ count: COUNT_S, hold: HOLD_MS, tear: TEAR_S }] = useState(() =>
    window.matchMedia(PHONE).matches ? TIMING.phone : TIMING.desktop,
  );
  const [phase, setPhase] = useState<"load" | "tear" | "done">("load");
  const [full, setFull] = useState(false);
  const progress = useMotionValue(0);
  // уровень краски: на 0% вся жидкость под логотипом, на 100% — до краёв
  const level = useTransform(progress, (v) => `${100 - v}%`);
  const pct = useTransform(progress, (v) => `${String(Math.round(v)).padStart(3, "0")}%`);

  const root = useRef<HTMLDivElement>(null);
  const ctrl = useRef<AnimationPlaybackControls | null>(null);
  const torn = useRef(false);
  const unlock = useRef<(() => void) | null>(null);

  // на 100% логотип проявляется целиком
  useMotionValueEvent(progress, "change", (v) => setFull(v >= 100));

  const tear = useCallback(() => {
    if (torn.current) return;
    torn.current = true;
    ctrl.current?.stop();
    progress.set(100);
    rememberPreloaderShown();
    unlock.current?.();
    // hero начинает интро прямо во время срыва
    markReady();
    setPhase("tear");
  }, [progress]);

  // блокировка скролла на всё время показа
  useEffect(() => {
    window.scrollTo(0, 0);
    const release = lockScroll();
    unlock.current = release;
    return release;
  }, []);

  // счётчик «рывками», как настоящая загрузка
  useEffect(() => {
    if (torn.current) return;
    let alive = true;
    let t = 0;
    ctrl.current = animate(progress, [0, 12, 19, 46, 58, 83, 100], {
      duration: reduce ? 0.4 : COUNT_S,
      times: [0, 0.14, 0.27, 0.46, 0.6, 0.8, 1],
      ease: "easeOut",
      onComplete: () => {
        if (alive) t = window.setTimeout(tear, HOLD_MS);
      },
    });
    return () => {
      alive = false;
      clearTimeout(t);
      ctrl.current?.stop();
    };
  }, [progress, reduce, tear, COUNT_S, HOLD_MS]);

  // пока постер на экране, страница под ним недоступна: inert на main/header/footer
  // (Nav и Footer — ленивые и появляются позже, поэтому следим за детьми #root)
  useEffect(() => {
    if (phase !== "load") return;
    const sel = "main, header, footer";
    const apply = () => document.querySelectorAll<HTMLElement>(sel).forEach((el) => el.setAttribute("inert", ""));
    apply();
    const host = root.current?.parentElement ?? document.body;
    const mo = new MutationObserver(apply);
    mo.observe(host, { childList: true });
    root.current?.focus({ preventScroll: true });
    return () => {
      mo.disconnect();
      document.querySelectorAll<HTMLElement>(sel).forEach((el) => el.removeAttribute("inert"));
    };
  }, [phase]);

  // пропуск с клавиатуры; Enter/Space не должны заодно «нажать» что-то под постером, Tab — увести фокус
  useEffect(() => {
    if (phase !== "load") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") e.preventDefault();
      else if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        tear();
      }
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [phase, tear]);

  // страховка: если анимация срыва не отчиталась (reduced motion, фоновая вкладка) — всё равно убираемся
  useEffect(() => {
    if (phase !== "tear") return;
    const t = window.setTimeout(() => setPhase("done"), (TEAR_S + LAG_S) * 1000 + 400);
    return () => clearTimeout(t);
  }, [phase, TEAR_S]);

  if (phase === "done") return null;
  const tearing = phase === "tear";
  const away = reduce ? { opacity: 0 } : { y: "-112%" };
  const stay = reduce ? { opacity: 1 } : { y: "0%" };

  return (
    <div
      ref={root}
      data-native-cursor
      role="status"
      aria-label="Загрузка сайта"
      tabIndex={-1}
      onClick={tear}
      className={`fixed inset-0 z-[110] select-none outline-none ${tearing ? "pointer-events-none" : "cursor-pointer"}`}
    >
      {/* токсичный слой под постером: мелькает полосой между двумя срывами */}
      <motion.div
        aria-hidden
        className="absolute inset-0 bg-toxic"
        initial={false}
        animate={tearing ? away : stay}
        transition={{ duration: TEAR_S, delay: LAG_S, ease: TEAR }}
        onAnimationComplete={() => tearing && setPhase("done")}
      >
        <TornEdge side="bottom" color="var(--color-toxic)" fiber="var(--color-paper)" height={46} seed={23} density={58} />
      </motion.div>

      {/* чернильный постер */}
      <motion.div
        className="absolute inset-0 bg-ink"
        initial={false}
        animate={tearing ? away : stay}
        transition={{ duration: TEAR_S, ease: TEAR }}
      >
        <TornEdge side="bottom" color="var(--color-ink)" fiber="var(--color-paper)" height={64} seed={7} density={64} />

        <div aria-hidden className="relative h-full overflow-hidden">
          {/* строки развёртки, как на старом мониторе */}
          <div className="pointer-events-none absolute inset-0" style={SCANLINES} />
          <div className="relative flex h-full flex-col items-center justify-center gap-7 px-5 md:gap-9">
            <LogoFlask level={level} full={full} reduce={!!reduce} />
            {/* моно с разрядкой: хвост разрядки после «%» уравновешен отступом слева — число по центру */}
            <motion.span className="pl-[0.4em] font-mono text-[clamp(11px,3.2vw,13px)] font-medium tabular-nums tracking-[0.4em] text-toxic md:text-[14px]">
              {pct}
            </motion.span>
          </div>
        </div>
      </motion.div>
      <span className="sr-only">Загрузка…</span>
    </div>
  );
}

const SCANLINES: CSSProperties = {
  backgroundImage: "repeating-linear-gradient(to bottom, rgb(31 242 255 / 0) 0 2px, rgb(31 242 255 / 0.08) 2px 3px)",
};

/** Тот же файл — маска силуэта и логотип на 100%: один запрос (его заранее грузит index.html, когда будет прелоадер). */
const LOGO = MEDIA.logoFlat.w1280;
const LOGO_MASK: CSSProperties = {
  WebkitMaskImage: `url(${LOGO})`,
  maskImage: `url(${LOGO})`,
  WebkitMaskSize: "100% 100%",
  maskSize: "100% 100%",
  WebkitMaskRepeat: "no-repeat",
  maskRepeat: "no-repeat",
};

/**
 * Логотип-колба. Включается, как кинескоп: из тонкой полоски разворачивается пустой тёмный силуэт —
 * без вспышки, чтобы первой яркой была сама краска. Краска поднимается снизу по уровню счёта (сначала
 * наполняются подтёки), по поверхности бежит волна; на 100% проявляется настоящий логотип с толчком.
 */
function LogoFlask({ level, full, reduce }: { level: MotionValue<string>; full: boolean; reduce: boolean }) {
  return (
    <motion.div
      className="relative aspect-[1551/845] w-[min(72vw,320px)] md:w-[clamp(300px,28vw,480px)]"
      initial={reduce ? false : { scaleY: 0.012, scaleX: 1.2 }}
      animate={{ scaleY: 1, scaleX: 1 }}
      transition={{ duration: 0.38, delay: 0.12, ease: [0.2, 0.9, 0.2, 1] }}
    >
      <motion.div
        className="absolute inset-0"
        animate={full && !reduce ? { scale: [1, 1.05, 1] } : { scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <div className="absolute inset-0 overflow-hidden" style={LOGO_MASK}>
          {/* пустая колба */}
          <div className="absolute inset-0 bg-[rgb(150_190_255/0.1)]" />
          {/* краска; волна — та же бегущая полоса, что у marquee: лента вдвое шире, сдвиг на половину */}
          <motion.div className="absolute inset-0" style={{ y: level }}>
            <div className="absolute bottom-[calc(100%-1px)] left-0 h-[8%] w-[200%] animate-marquee [--marquee-dur:1.4s] motion-reduce:animate-none">
              <svg viewBox="0 0 200 10" preserveAspectRatio="none" className="block h-full w-full fill-toxic">
                <path d="M0 10V5Q12.5 0 25 5T50 5T75 5T100 5T125 5T150 5T175 5T200 5V10Z" />
              </svg>
            </div>
            <div className="absolute inset-0 bg-[linear-gradient(to_bottom,var(--color-toxic),var(--color-sky)_45%,var(--color-cobalt))]" />
          </motion.div>
        </div>
        <motion.img
          src={LOGO}
          alt=""
          width={1551}
          height={845}
          draggable={false}
          decoding="async"
          className="absolute inset-0 h-full w-full"
          initial={false}
          animate={{ opacity: full ? 1 : 0 }}
          transition={{ duration: 0.35 }}
        />
      </motion.div>
    </motion.div>
  );
}
