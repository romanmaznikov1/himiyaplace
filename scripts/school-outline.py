"""
Контуры букв фоновой надписи героя «Школа танцев» → src/sections/hero/school-outline.ts.

Надпись рисуется путями, а не текстом: её растягивают по высоте (preserveAspectRatio="none"), а обводка
у путей остаётся ровной (vector-effect: non-scaling-stroke). У текста со scaleY горизонтальные линии
букв толще вертикальных. Шрифт тот же, что у .display: Sofia Sans Extra Condensed 900, заглавные,
трекинг −0.01em. Поменяли слова или шрифт — перегенерируйте:

    python3 -m venv /tmp/fv && /tmp/fv/bin/pip install fonttools brotli uharfbuzz
    /tmp/fv/bin/python scripts/school-outline.py
"""

import io
import re
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "public/fonts/sofia-cyrillic.woff2"
OUT = ROOT / "src/sections/hero/school-outline.ts"
WORDS = ["ШКОЛА", "ТАНЦЕВ"]
WEIGHT = 900
TRACKING = -10  # −0.01em при 1000 единиц на em

font = instancer.instantiateVariableFont(TTFont(FONT), {"wght": WEIGHT})
font.flavor = None
glyphs, order = font.getGlyphSet(), font.getGlyphOrder()
cap = font["OS/2"].sCapHeight

# HarfBuzz расставляет буквы с кернингом — по тому же экземпляру шрифта
ttf = io.BytesIO()
font.save(ttf)
shaper = hb.Font(hb.Face(hb.Blob(ttf.getvalue())))


def word_path(word: str):
    buf = hb.Buffer()
    buf.add_str(word)
    buf.guess_segment_properties()
    hb.shape(shaper, buf, {"kern": True})
    placed, x = [], 0
    for i, (info, pos) in enumerate(zip(buf.glyph_infos, buf.glyph_positions)):
        name = order[info.codepoint]
        bounds = BoundsPen(glyphs)
        glyphs[name].draw(bounds)
        placed.append((name, x + pos.x_offset, bounds.bounds))
        x += pos.x_advance + TRACKING
    left = placed[0][1] + placed[0][2][0]
    right = placed[-1][1] + placed[-1][2][2]
    pen = SVGPathPen(glyphs, ntos=lambda v: f"{round(v)}")
    for name, dx, _ in placed:
        # y вниз: 0 — верх заглавных, cap — базовая линия
        glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, dx - left, cap)))
    d = re.sub(r"\s+", " ", pen.getCommands()).strip()
    depth = max(-b[1] for _, _, b in placed)  # ниже базовой линии: хвост Ц, свес О
    return {"word": word, "w": round(right - left), "depth": round(depth), "d": d}


paths = [word_path(w) for w in WORDS]
lines = [
    "/**",
    " * Контуры «ШКОЛА» и «ТАНЦЕВ» — фоновая надпись героя (Hero.tsx, .hx-school). Сгенерировано",
    " * scripts/school-outline.py из Sofia Sans Extra Condensed 900, руками не править.",
    f" * Единицы шрифта: y = 0 — верх заглавных, {cap} — базовая линия; depth — насколько буквы уходят ниже неё.",
    " */",
    f"export const SCHOOL_CAP = {cap};",
    "",
    "export const SCHOOL_WORDS = [",
]
for p in paths:
    lines.append(f'  {{ word: "{p["word"]}", w: {p["w"]}, depth: {p["depth"]}, d: "{p["d"]}" }},')
lines += ["] as const;", ""]
OUT.write_text("\n".join(lines), encoding="utf-8")
print(f"{OUT.relative_to(ROOT)}: {', '.join(f'{p['word']} {p['w']}×{cap}+{p['depth']}' for p in paths)}, {OUT.stat().st_size} байт")
