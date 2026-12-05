import StackingCards, { StackingCardItem } from "@/components/ui/stacking-cards";
import { DIRECTIONS } from "@/lib/content";

import { DirectionPanel } from "./directions/DirectionPanel";
import { Intro } from "./directions/Intro";
import { useStackGeometry } from "./directions/useStackGeometry";
import "./directions/directions.css";

/**
 * «Направления»: интро наезжает рваным краем на приколотый hero, дальше полноэкранные панели направлений
 * стопкой (StackingCards) — каждая следующая с рваным верхом накрывает предыдущую,
 * а накрытая чуть уменьшается, темнеет и «отклеивается».
 */
const COUNT = DIRECTIONS.length + 1;

/** Свой слой у карточки стопки: панель в ней каждый кадр скролла сдвигается, уменьшается и наклоняется — без перерастра. */
const ITEM_INNER = "will-change-transform";

/**
 * Обрезка вбок — на самой «липкой» карточке, а не на корне секции, как у остальных секций.
 * Углы «отклеенной» панели вылезают за край экрана: без обрезки страницу в Safari можно сдвинуть пальцем вбок.
 * А на корне (там isolate) обрезка в Safari на iPhone заставляет sticky-карточку на каждом шаге прокрутки
 * прыгать на 1px вверх-вниз — уходящая под следующую панель «тряслась».
 */
const ITEM = "h-auto overflow-x-clip";

export default function Directions() {
  const g = useStackGeometry(COUNT);

  return (
    <section id="directions" className="relative isolate bg-ink">
      <div ref={g.wrapRef}>
        {/* Своё уменьшение StackingCards выключено: оно шло от общего прогресса стопки и начиналось задолго
            до наезда следующей панели (на телефоне панели выше экрана) — низ накрываемой панели отрывался от края
            экрана, и между зубцами рваного края следующей проглядывал чёрный фон. Панели уменьшаются сами, от cover —
            только пока их накрывают (COVER_SHRINK). */}
        <StackingCards totalCards={COUNT} scaleMultiplier={0}>
          <StackingCardItem index={0} topPosition="0px" className={ITEM} innerClassName={ITEM_INNER} style={{ top: g.stickyTop[0] }}>
            <Intro cover={g.cover[0]} panelRef={g.itemRefs[0]} onJump={(i) => g.scrollToItem(i + 1)} />
          </StackingCardItem>
          {DIRECTIONS.map((d, i) => (
            <StackingCardItem
              key={d.id}
              index={i + 1}
              topPosition="0px"
              className={ITEM}
              innerClassName={ITEM_INNER}
              style={{ top: g.stickyTop[i + 1] }}
            >
              <DirectionPanel
                d={d}
                index={i}
                enter={g.enter[i + 1]}
                cover={g.cover[i + 1]}
                panelRef={g.itemRefs[i + 1]}
              />
            </StackingCardItem>
          ))}
        </StackingCards>
      </div>
    </section>
  );
}
