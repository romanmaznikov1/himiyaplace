import { useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

import { ArrowIcon } from "@/components/ui/sticker-button";
import { FAQ } from "@/lib/content";
import { EASE_OUT_EXPO } from "@/lib/motion";
import { cn } from "@/lib/utils";

type Item = (typeof FAQ.items)[number];

/**
 * Аккордеон вопросов: строки во всю ширину колонки с толстой чертой, как контакты. Вопрос — кнопка
 * (aria-expanded / aria-controls), ответ — region; открыть можно несколько сразу, первый открыт.
 */
export function FaqList({ className }: { className?: string }) {
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set([0]));
  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <ul className={cn("border-t-2 border-ink", className)}>
      {FAQ.items.map((item, i) => (
        <FaqRow key={item.q} item={item} index={i} open={open.has(i)} onToggle={() => toggle(i)} />
      ))}
    </ul>
  );
}

function FaqRow({ item, index, open, onToggle }: { item: Item; index: number; open: boolean; onToggle: () => void }) {
  const id = useId();
  const reduce = useReducedMotion();
  const link = "link" in item ? item.link : undefined;

  return (
    <li className="border-b-2 border-ink">
      <h3>
        <button
          type="button"
          id={`${id}-q`}
          aria-expanded={open}
          aria-controls={`${id}-a`}
          onClick={onToggle}
          data-cursor="hover"
          className="group/q flex w-full items-start gap-4 py-5 text-left outline-none focus-visible:bg-ink/[0.06] md:gap-8 md:py-7"
        >
          <span
            aria-hidden
            className={cn(
              "label mt-[0.35em] hidden w-8 shrink-0 tabular-nums transition-colors duration-300 md:block",
              open ? "text-cobalt-deep" : "text-ink/55",
            )}
          >
            0{index + 1}
          </span>
          <span className="display min-w-0 flex-1 text-[22px] leading-[0.98] transition-transform duration-300 ease-[var(--ease-out-expo)] group-hover/q:translate-x-1 md:text-[30px] xl:text-[36px]">
            {item.q}
          </span>
          {/* «+» поворачивается в «×»: открыт ответ — кружок залит */}
          <span
            aria-hidden
            className={cn(
              "relative grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink transition-colors duration-300 md:size-12",
              open ? "bg-ink text-toxic" : "text-ink group-hover/q:bg-ink group-hover/q:text-toxic",
            )}
          >
            <span
              className={cn(
                "relative block size-4 transition-transform duration-300 ease-[var(--ease-out-expo)] md:size-5",
                open && "rotate-45",
              )}
            >
              <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-current" />
              <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-current" />
            </span>
          </span>
        </button>
      </h3>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-a`}
            role="region"
            aria-labelledby={`${id}-q`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.45, ease: EASE_OUT_EXPO }}
            className="overflow-hidden"
          >
            <div className="pb-6 pr-14 md:pb-8 md:pl-16 md:pr-20">
              <p className="max-w-2xl text-[16px] leading-relaxed text-ink/80 md:text-[17px]">
                {item.a}
              </p>
              {link && (
                <a
                  href={link.url}
                  data-cursor="hover"
                  className="label mt-4 inline-block text-cobalt-deep underline-offset-4 hover:underline focus-visible:underline"
                >
                  {link.label}
                  {/* стрелка в строке текста: при переносе едет за последним словом, а не к правому краю */}
                  <span aria-hidden className="ml-2 inline-block size-3.5 align-[-0.2em] [&>svg]:size-full">
                    <ArrowIcon />
                  </span>
                </a>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}
