import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type Variants,
} from "motion/react";

import { navigateTo } from "@/components/layout/nav/navigate";
import { LoopVideo } from "@/components/ui/loop-video";
import { Magnetic } from "@/components/ui/magnetic";
import { MotionBlurTitle } from "@/components/ui/motion-blur-title";
import { ScrambleText } from "@/components/ui/scramble-text";
import { StickerButton, TelegramIcon } from "@/components/ui/sticker-button";
import { Tape } from "@/components/ui/tape";
import { useMedia } from "@/hooks/useMedia";
import { CONTACTS, MEDIA, TRIAL } from "@/lib/content";
import { onReady } from "@/lib/ready";
import { clamp, rub } from "@/lib/utils";

import { fadeIn, riseIn } from "./hero/parts";
import { SCHOOL_CAP, SCHOOL_WORDS } from "./hero/school-outline";
import { blurFrom, blurTo } from "@/lib/motion";

const EASE = [0.16, 1, 0.3, 1] as const;
const TAPE = ["ХИМИЯ", "ХИП-ХОП", "ХАЙ ХИЛС", "КОНТЕМП", "ЭЛЕКТРО", "ALL STYLES"];

/** Насколько хвост «Ц» уходит ниже строки, в долях её высоты: под него .hx-school оставляет место. */
const SCHOOL_TAIL = Math.max(...SCHOOL_WORDS.map((w) => w.depth)) / SCHOOL_CAP;

/*
 * Петля логотипа. Телефон (портрет и боком) получает 1280×720 (MEDIA.logoLoop.phone): кадр там ≈ 550–590 CSS px,
 * а 1080p — это лишние ~40% байт на мобильной сети и в 2.25 раза больше пикселей на декод каждого кадра.
 * Выбираем один раз до первого рендера: <source> вставляются однократно. Запрос — тот же, что у preload
 * постера в index.html: менять вместе.
 */
const PHONE = "(max-width: 767px), (max-height: 500px)";
const pickLoop = () => (window.matchMedia(PHONE).matches ? MEDIA.logoLoop.phone : MEDIA.logoLoop);

/** Directions начинается на 100svh из 145svh высоты hero: дальше hero целиком под ней. */
const COVERED_AT = 100 / 145;

/*
 * Раскладка. Портрет (телефон, планшет стоя) — колонка: шапка постера / логотип / слоган и CTA.
 * Ландшафт — постер поверх кадра: логотип по центру, внизу слева полоса «подпись + слоган + CTA»,
 * справа скотч наискосок через угол. Размер кадра считается от свободной высоты между баром (--rt)
 * и нижней полосой (--rb): логотип с подтёками занимает ≈ 0.155…0.865 высоты кадра 16:9,
 * т.е. ширина кадра = свободная высота × 2.5. Падающие капли гаснут маской ниже кончиков подтёков,
 * поэтому в слоган не попадают.
 */
const CSS = `
/* iOS Safari 26+: если у нижней кромки экрана под пальцем оказывается прилипший слой, Safari заливает полосу
   под стеклянной панелью вкладок сплошным цветом — рваный край «Направлений» внизу первого экрана лежал на
   тёмной полосе. Нижние 64px сцены не рисуем: их всё равно закрывает рваный край интро (высота 64px), а в его
   выемках тот же bg-ink секции. 24px мало — проверено в симуляторе. */
@media (hover: none) and (orientation: portrait) {
  .hx { clip-path: inset(0 0 64px 0); }
}
.hx {
  --rt: 68px;
  --hb: max(76px, 7.5svh);
  --tg: clamp(30px, 3.1vw, 48px);
  --tl: 2;
  --rb: calc(var(--hb) + 36px + var(--tl) * 0.84 * var(--tg));
}
@media (min-width: 1360px) { .hx { --tl: 1; } }
/* телефон боком: слоган от высоты экрана (22px читался подписью при пустой ширине); кадр логотипа
   сам ужимается по --rb */
@media (max-height: 500px) {
  .hx { --rt: 50px; --hb: 74px; --tg: clamp(22px, 8svh, 36px); --tl: 2; --rb: calc(var(--hb) + 10px + 1.68 * var(--tg)); }
}
/* портрет: кадр 150% ширины (логотип ≈ 94% экрана), но логотип с подтёками влезает по высоте зоны с запасом;
   если по высоте есть свободное место — чуть ниже центра, ближе к слогану */
.hx-frame {
  --w: min(150cqw, 240cqh);
  left: 50%;
  width: var(--w);
  top: calc(50cqh + clamp(0px, 50cqh - 0.211 * var(--w) - 10px, 4cqh));
  translate: -50% -50%;
}
@media (orientation: landscape) {
  .hx-frame {
    width: min(116cqw, (100cqh - var(--rt) - var(--rb)) * 2.5);
    top: calc(var(--rt) + (100cqh - var(--rt) - var(--rb)) / 2);
  }
}
/* «Школа танцев» за логотипом — стоит на месте. Буквы вытянуты по высоте на всю зону логотипа: верх и низ
   каждой выходят из-за логотипа, и надпись читается. Это пути (hero/school-outline.ts), а не текст: svg тянется
   без сохранения пропорций, обводка остаётся ровной (non-scaling-stroke). Хвост «Ц» (--tail высоты строки)
   уходит ниже рамки — под него оставлено место. Портрет: две строки во всю ширину зоны. Ландшафт: одна строка
   на 94% ширины между баром и нижней полосой.
   Только контур, без заливки. Цвет: логотип ложится сверху через lighten (максимум по каналам), а в его теле
   R ≥ 10, G ≥ 114, B ≥ 150 — обводка просвечивает лишь в тенях по краям (≈ 5% пикселей). Синий ярче, например
   #3b7bff, проступает сквозь логотип полосами */
.hx-school {
  --gap: 2.5cqh;
  left: 3cqw;
  right: 3cqw;
  top: 3cqh;
  height: calc((92cqh - var(--gap)) / (2 + var(--tail)) * 2 + var(--gap));
  gap: var(--gap);
  fill: none;
  stroke: rgb(10 120 205);
  stroke-width: 2px;
  stroke-linejoin: round;
}
.hx-school svg { width: 100%; min-height: 0; flex: 1 1 0; }
@media (orientation: landscape) {
  .hx-school {
    --st: 1.5cqh;
    top: calc(var(--rt) + var(--st));
    height: calc((100cqh - var(--rt) - var(--rb) - var(--st) - 1.5cqh) / (1 + var(--tail)));
    gap: 3.5cqw;
  }
  .hx-school svg { width: auto; height: 100%; min-width: 0; flex: var(--w) 1 0; }
}
/* телефон боком: логотип в баре с подтёками — буквам отступ побольше */
@media (orientation: landscape) and (max-height: 500px) { .hx-school { --st: 4cqh; } }
@media (min-width: 1024px) { .hx-school { stroke-width: 2.5px; } }
/* ландшафт: скотч наискосок через правый нижний угол — оба конца за краями кадра. Центр ленты пересекает
   низ кадра в --td от правого края; низ контейнера уходит на 12svh под кадр (по наклону 22°: tg ≈ 0.404) */
.hx-tape {
  --td: clamp(138px, 11.5vw, 220px);
  bottom: -12svh;
  right: calc(var(--td) + 12svh * 0.404 - 23px);
}
.hx-video {
  -webkit-mask-image: linear-gradient(#000 87%, transparent 93%);
  mask-image: linear-gradient(#000 87%, transparent 93%);
}
/* hero целиком под Directions: не рисуем и не считаем его (видео на паузе — проп paused) */
.hx[data-covered] { content-visibility: hidden; }
.hx[data-covered] *, .hx[data-covered] *::before, .hx[data-covered] *::after { animation-play-state: paused !important; }
`;

const videoIn: Variants = {
  off: { opacity: 0, scale: 1.15, ...blurFrom(30) },
  on: {
    opacity: 1,
    scale: 1,
    ...blurTo(),
    transition: { duration: 1.1, ease: EASE },
    transitionEnd: { filter: "none" },
  },
};

const tapeIn: Variants = {
  off: ({ x, y }: { x: number; y: number; d: number }) => ({ opacity: 0, scale: 1.25, x, y }),
  on: ({ d }: { x: number; y: number; d: number }) => ({
    opacity: 1,
    scale: 1,
    x: 0,
    y: 0,
    transition: { type: "spring", stiffness: 380, damping: 20, mass: 0.9, delay: d },
  }),
};


/** Лента-скотч с бликом пластика поверх. */
function HeroTape({
  variant,
  reverse,
  speed,
  className,
  style,
}: {
  variant: "toxic" | "cobalt";
  reverse?: boolean;
  speed: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`relative ${className ?? ""}`} style={style}>
      <Tape
        text={TAPE}
        variant={variant}
        reverse={reverse}
        speed={speed}
        className="w-full"
        textClassName="text-[clamp(17px,1.9vw,30px)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(180deg,rgb(255_255_255/0.45)_0%,transparent_38%,transparent_70%,rgb(0_0_0/0.14)_100%)] mix-blend-soft-light"
      />
    </div>
  );
}

/** Магнит — только под мышью: на тач-экране это лишняя обёртка с двумя пружинами. */
function Mag({ on, children }: { on: boolean; children: ReactNode }) {
  return on ? <Magnetic strength={0.25}>{children}</Magnetic> : children;
}

export default function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const [go, setGo] = useState(false);
  const [loop] = useState(pickLoop);
  // параллакс и магниты — только для мыши; на телефоне кадр с видео остаётся без 3D-трансформа
  const fine = useMedia("(hover: hover) and (pointer: fine)");

  // интро стартует, когда прелоадер ушёл (в ?only=hero — сразу)
  useEffect(() => onReady(() => setGo(true)), []);

  /* --- «Отодвигание» сцены, пока Directions наезжает снизу (последние 45svh) --- */
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const stageScale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 0.88]);
  const stageY = useTransform(scrollYProgress, [0, 1], ["0svh", reduce ? "0svh" : "-4svh"]);
  // Прозрачности — функцией, а не диапазонами: диапазоны над useScroll({ target }) motion переносит в нативную
  // ViewTimeline-анимацию, а в Safari 26 она после прокрутки вниз и обратно застревала на промежуточном кадре —
  // слоган и кнопка оставались блеклыми на самом верху. Функцию motion не ускоряет: значение считает JS.
  const dim = useTransform(scrollYProgress, (p) => clamp(p, 0, 1) * 0.55);
  const headOpacity = useTransform(scrollYProgress, (p) => 1 - clamp(p / 0.5, 0, 1));
  const headY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -70]);
  const ctaOpacity = useTransform(scrollYProgress, (p) => 1 - clamp(p / 0.4, 0, 1));
  const tapeX = useTransform(scrollYProgress, [0, 1], ["0vw", reduce ? "0vw" : "-10vw"]);
  const tapeY = useTransform(scrollYProgress, [0, 1], ["0svh", reduce ? "0svh" : "-12svh"]);

  /* --- Hero накрыт Directions целиком: видео на паузу, сцену не рисуем --- */
  const { scrollYProgress: passed } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const [covered, setCovered] = useState(false);
  useMotionValueEvent(passed, "change", (p) => setCovered(p > COVERED_AT + 0.002));

  /* --- Параллакс за мышью: кадр с логотипом плывёт и наклоняется, фон — навстречу --- */
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const spring = { stiffness: 90, damping: 18, mass: 0.7 };
  const sx = useSpring(mx, spring);
  const sy = useSpring(my, spring);
  const vx = useTransform(sx, (v) => v * 10);
  const vy = useTransform(sy, (v) => v * 10);
  const rotY = useTransform(sx, (v) => v * 3);
  const rotX = useTransform(sy, (v) => v * -3);
  const bgX = useTransform(sx, (v) => v * -22);
  const bgY = useTransform(sy, (v) => v * -12);

  useEffect(() => {
    if (reduce || !fine) return;
    const onMove = (e: PointerEvent) => {
      mx.set((e.clientX / window.innerWidth) * 2 - 1);
      my.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduce, fine, mx, my]);

  const toDirections = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    navigateTo("directions", { keyboard: e.detail === 0 });
  };

  // < 360px (iPhone SE 1, узкие Android) обе наклейки должны влезть в одну строку
  const btn =
    "whitespace-nowrap px-3.5 text-[0.75rem] tracking-[0.06em] max-[359px]:gap-1.5 max-[359px]:px-2.5 max-[359px]:text-[0.69rem] max-[359px]:tracking-[0.03em] md:px-6 md:py-3.5 md:text-[0.88rem] md:tracking-[0.1em] xl:px-7 xl:py-4 xl:text-[0.95rem] [@media(max-height:500px)]:px-3.5 [@media(max-height:500px)]:py-2.5 [@media(max-height:500px)]:text-[0.72rem]";

  return (
    <section ref={ref} id="top" className="relative isolate h-[145svh] bg-ink">
      <h1 className="sr-only">Химия — школа танцев в Ставрополе</h1>

      <div className="hx sticky top-0 h-svh overflow-hidden bg-ink" data-covered={covered || undefined}>
        <style>{CSS}</style>

        {/* свой слой: «отодвигание» на скролле — работа композитора, а не перерисовка всей сцены */}
        <motion.div
          className="absolute inset-0 origin-[50%_45%] will-change-transform"
          style={{ scale: stageScale, y: stageY }}
          initial={reduce ? false : "off"}
          animate={reduce || go ? "on" : "off"}
        >
          <div className="absolute inset-0 flex flex-col landscape:block">
            {/* --- портрет: шапка постера — подпись и скотч поперёк (pb — запас под наклон скотча) --- */}
            <motion.div
              aria-hidden
              className="relative z-[5] shrink-0 pb-[4.5vw] pt-[84px] will-change-[opacity,transform] md:pt-[104px] landscape:hidden [@media(max-height:700px)]:pt-[76px]"
              style={{ opacity: headOpacity, y: headY }}
            >
              {/* подпись в две строки, вторая подсвечена; высота задана заранее (строки появляются после интро)
                  и на строку больше прежней — оболочка в index.html (--hdr) учитывает это */}
              <div className="flex min-h-[2.164rem] flex-col px-6 md:min-h-[2.74rem] md:px-10">
                {go && (
                  <>
                    <ScrambleText text="Школа танцев" className="label block text-paper md:text-[0.95rem]" duration={650} />
                    <ScrambleText text={CONTACTS.city} className="label block text-toxic md:text-[0.95rem]" duration={750} />
                  </>
                )}
              </div>
              <motion.div className="-mx-[8vw] mt-5 md:mt-8" style={{ x: tapeX }}>
                <motion.div variants={tapeIn} custom={{ x: -120, y: 0, d: 0.32 }}>
                  <HeroTape variant="toxic" speed={26} className="-rotate-[5deg]" />
                </motion.div>
              </motion.div>
            </motion.div>

            {/* --- зона логотипа: контейнер, по которому считается размер кадра --- */}
            <div className="relative z-[1] min-h-0 flex-1 [container-type:size] landscape:absolute landscape:inset-0">
              {/* фон: гигантская контурная «Школа танцев» (буквы вытянуты на всю высоту зоны) и полутон — видны
                  сквозь тёмный фон видео (lighten). Надпись неподвижна (только чуть уходит от мыши вместе с фоном):
                  портрет — две строки, ландшафт — одна */}
              <motion.div aria-hidden className="absolute inset-0" style={fine ? { x: bgX, y: bgY } : undefined}>
                <motion.div
                  variants={fadeIn}
                  custom={0.25}
                  className="hx-school absolute flex flex-col landscape:flex-row"
                  style={{ "--tail": SCHOOL_TAIL } as CSSProperties}
                >
                  {SCHOOL_WORDS.map(({ word, w, d }) => (
                    <svg
                      key={word}
                      viewBox={`0 0 ${w} ${SCHOOL_CAP}`}
                      preserveAspectRatio="none"
                      overflow="visible"
                      className="block"
                      style={{ "--w": w } as CSSProperties}
                    >
                      <path d={d} vectorEffect="non-scaling-stroke" />
                    </svg>
                  ))}
                </motion.div>
                <div className="halftone absolute -left-[10%] bottom-[-10%] h-[60%] w-[55%] text-cobalt opacity-40 [--dot:9px] [mask-image:radial-gradient(closest-side,#000,transparent)]" />
                <div className="halftone absolute -right-[12%] top-[-8%] h-[55%] w-[50%] text-cobalt-deep opacity-35 [--dot:8px] [mask-image:radial-gradient(closest-side,#000,transparent)]" />
              </motion.div>

              {/* кадр 16:9 с логотипом (логотип ≈ 63% ширины кадра); размеры и позиция — .hx-frame */}
              <motion.div
                aria-hidden
                className="hx-frame absolute aspect-video mix-blend-lighten"
                style={fine ? { x: vx, y: vy, rotateX: rotX, rotateY: rotY, transformPerspective: 1400 } : undefined}
              >
                <motion.div variants={videoIn} className="h-full w-full">
                  <LoopVideo
                    eager
                    src={loop.mp4}
                    webm={loop.webm}
                    poster={loop.poster}
                    fallback={MEDIA.logoLoop.anim}
                    paused={covered}
                    className="hx-video h-full w-full object-cover"
                  />
                </motion.div>
              </motion.div>
            </div>

            {/* --- низ: (ландшафт) подпись школы, слоган, CTA --- */}
            <motion.div
              className="relative z-[6] flex shrink-0 flex-col items-start gap-5 px-6 pb-[96px] will-change-[opacity] max-[359px]:px-5 md:gap-7 md:px-10 md:pb-[120px] landscape:absolute landscape:inset-x-0 landscape:bottom-[var(--hb)] landscape:flex-row landscape:items-end landscape:gap-8 landscape:pl-[max(48px,env(safe-area-inset-left))] landscape:pr-[max(48px,env(safe-area-inset-right))] landscape:pb-0 xl:landscape:gap-10 xl:landscape:px-16 portrait:[@media(max-height:700px)]:gap-4 portrait:[@media(max-height:700px)]:pb-[84px] [@media(max-height:500px)]:gap-6 [@media(max-height:500px)]:pl-[max(24px,env(safe-area-inset-left))] [@media(max-height:500px)]:pr-[max(24px,env(safe-area-inset-right))]"
              style={{ opacity: ctaOpacity }}
            >
              <motion.div variants={riseIn} custom={0.42} className="min-w-0">
                {/* боком — одна строка через « · » (высота подписи заложена в --rb) */}
                <span aria-hidden className="label mb-2.5 hidden text-paper/85 landscape:block [@media(max-height:500px)]:hidden">
                  {go && (
                    <>
                      <ScrambleText text="Школа танцев" duration={650} />
                      {" · "}
                      <ScrambleText text={CONTACTS.city} duration={750} className="text-toxic" />
                    </>
                  )}
                </span>
                {/* портрет: каждая строка — в одну строку и в запасном шрифте, высота блока не меняется, когда приходит
                    Sofia (CLS). Боком блок не зажат по ширине — там перенос остаётся страховкой от наезда на CTA */}
                <p className="display flex flex-col text-[clamp(28px,11vw,72px)] text-paper portrait:whitespace-nowrap landscape:text-[length:var(--tg)] min-[1360px]:landscape:flex-row min-[1360px]:landscape:gap-[0.2em]">
                  <MotionBlurTitle
                    as="span"
                    text="Твоя химия с танцем"
                    blur="left"
                    edge={7}
                    reveal={false}
                    velocitySkew={false}
                    accents={{ 1: "text-toxic" }}
                    className="block"
                  />
                  <MotionBlurTitle as="span" text="начинается здесь" blur="right" edge={7} reveal={false} velocitySkew={false} className="block" />
                </p>
              </motion.div>
              <motion.div
                variants={riseIn}
                custom={0.52}
                className="pointer-events-auto flex shrink-0 flex-wrap items-center gap-3 max-[359px]:gap-2 md:gap-5 landscape:pb-1 [@media(max-height:500px)]:gap-3"
              >
                <Mag on={fine}>
                  <StickerButton
                    href={CONTACTS.telegram.url}
                    variant="toxic"
                    tilt={-3}
                    icon={<TelegramIcon />}
                    aria-label={`Пробное — ${rub(TRIAL.price)}: записаться в Telegram`}
                    className={btn}
                  >
                    Пробное — {rub(TRIAL.price)}
                  </StickerButton>
                </Mag>
                <Mag on={fine}>
                  {/* у outline-варианта ring перебивается shadow-hard — рамку рисуем border, подложка прячет капли */}
                  <StickerButton
                    href="#directions"
                    variant="outline"
                    tilt={2}
                    onClick={toDirections}
                    className={`${btn} border border-paper/70 bg-ink`}
                  >
                    Направления
                  </StickerButton>
                </Mag>
              </motion.div>
            </motion.div>
          </div>

          {/* --- виньетка и сканлайны (слои с запасом за края: при «отодвигании» их границы не читаются) --- */}
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-[8%] z-[3] bg-[radial-gradient(ellipse_65%_60%_at_50%_47%,transparent_55%,rgb(3_6_13/0.85)_100%)]"
          />
          <div aria-hidden className="scanlines pointer-events-none absolute -inset-[8%] z-[3] opacity-45" />

          {/* --- ландшафт: скотч наискосок через правый нижний угол, оба конца уходят за края (.hx-tape) --- */}
          <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-[5] hidden landscape:block" style={{ opacity: ctaOpacity }}>
            <motion.div
              className="hx-tape absolute top-[30%] w-[46px] origin-bottom rotate-[22deg] [container-type:size] [@media(max-height:500px)]:hidden"
              style={{ y: tapeY }}
            >
              <motion.div variants={tapeIn} custom={{ x: 90, y: -120, d: 0.36 }} className="absolute inset-0">
                <HeroTape
                  variant="cobalt"
                  speed={24}
                  className="absolute left-1/2 top-1/2 w-[100cqh] -translate-x-1/2 -translate-y-1/2 -rotate-90"
                />
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>

        {/* затемнение при наезде следующей секции */}
        <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-[7] bg-ink will-change-[opacity]" style={{ opacity: dim }} />
      </div>
    </section>
  );
}
