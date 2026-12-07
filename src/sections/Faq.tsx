import { MotionBlurTitle } from "@/components/ui/motion-blur-title";
import { Reveal } from "@/components/ui/reveal";
import { SectionLabel } from "@/components/ui/section-label";
import { StickerButton, TelegramIcon } from "@/components/ui/sticker-button";
import { TornEdge } from "@/components/ui/torn-edge";
import { CONTACTS, FAQ } from "@/lib/content";

import { FaqList } from "./faq/FaqList";

/**
 * Частые вопросы (аудит Gemini, раздел 4) — светлый «лист» ice между тёмными «Ценами» и синими «Залами»:
 * снимает страхи сразу после цены. Без номера в шапке ([?]) — нумерация остальных секций не сдвигается.
 * Слева заголовок лесенкой, подводка и кнопка в Telegram, справа — аккордеон.
 */
export default function Faq() {
  return (
    <section id="faq" className="relative isolate overflow-x-clip bg-ice pb-28 pt-20 text-ink md:pb-36 md:pt-28">
      <TornEdge side="top" color="var(--color-ice)" fiber="var(--color-cobalt)" seed={33} height={30} density={44} className="md:hidden" />
      <TornEdge side="top" color="var(--color-ice)" fiber="var(--color-cobalt)" seed={33} height={52} className="hidden md:block" />

      {/* фон: полутон и призрачный тег — как у соседних секций, но в тон светлого листа */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="halftone halftone-fade absolute -left-[14%] top-[8%] h-[36rem] w-[58%] text-cobalt/15 [--dot:9px]" />
        <span className="font-tag absolute -right-[6%] bottom-[6%] rotate-[-7deg] text-[44vw] leading-none text-cobalt/[0.07] lg:text-[24vw]">
          ask
        </span>
      </div>

      <div className="relative px-5 md:px-10 xl:px-16">
        <SectionLabel index="?" label={FAQ.label} tone="ink" bpm={100} />

        <h2 aria-label={FAQ.title.join(" ")} className="mt-8 md:mt-10">
          <span aria-hidden className="block">
            <MotionBlurTitle
              as="span"
              text={FAQ.title[0]}
              blur="left"
              edge={10}
              smear="soft"
              className="block text-[clamp(64px,19vw,120px)] md:text-[clamp(104px,12vw,210px)]"
            />
            <MotionBlurTitle
              as="span"
              text={FAQ.title[1]}
              blur="right"
              edge={10}
              smear="soft"
              delay={0.1}
              className="-mt-[0.04em] block pl-[0.55em] text-[clamp(64px,19vw,120px)] md:pl-[1.4em] md:text-[clamp(104px,12vw,210px)]"
            />
          </span>
        </h2>

        <div className="mt-10 grid gap-10 md:mt-14 lg:grid-cols-12 lg:gap-12">
          <Reveal className="lg:col-span-4" delay={0.1}>
            <div className="lg:sticky lg:top-28">
              <p className="max-w-sm text-[17px] leading-relaxed text-ink/80">{FAQ.lead}</p>
              <StickerButton
                href={CONTACTS.telegram.url}
                variant="ink"
                tilt={-3}
                icon={<TelegramIcon />}
                className="mt-7 focus-visible:outline-ink"
              >
                {FAQ.cta}
              </StickerButton>
            </div>
          </Reveal>

          <Reveal className="lg:col-span-8" delay={0.15} amount={0.1}>
            <FaqList />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
