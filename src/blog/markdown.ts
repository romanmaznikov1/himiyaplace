/**
 * Markdown-подмножество, которым написаны статьи блога (content/blog/*.md): абзацы, «## » и «### »,
 * списки «- » и «1. », цитаты «> » (последняя строка «— подпись»), ссылки, **жирный**, *курсив*
 * и вставки {{…}}. Блоки разделяются пустой строкой.
 *
 * Перенесено из сборщика прежнего сайта (tools/build-blog.mjs): статьи написаны под него, поэтому
 * правила те же. Добавлен только типограф ty() — как у текстов главной.
 */
import { ty } from "../lib/typograph";

const NBSP = " ";

export const esc = (s: string | number) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type Inserts = {
  /** {{schedule: HipHop (Михаил) | HipHop (Лиза)}} → «по понедельникам и средам в 18:00 и …» */
  schedule: (names: string[]) => string;
  /** Блочные вставки — абзац из одного {{prices}} или {{schedule-week}}. */
  blocks: Record<string, () => string>;
};

/** Строчная разметка: вставки расписания, ссылки, жирный, курсив, неразрывные пробелы. */
export function inline(text: string, ins: Inserts): string {
  let out = text.replace(/\{\{schedule:([^}]+)\}\}/g, (_, names: string) =>
    ins.schedule(names.split("|").map((s) => s.trim())),
  );
  out = esc(ty(out));
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, href: string) => {
    const external = /^https?:\/\//.test(href);
    return `<a href="${href}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${label}</a>`;
  });
  out = out.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\s][^*]*?)\*/g, "$1<em>$2</em>");
  // «2 400 ₽» не разрывается на две строки
  out = out.replace(/(\d) (?=\d{3}\b)/g, `$1${NBSP}`).replace(/ ₽/g, `${NBSP}₽`);
  return out;
}

export function markdown(src: string, ins: Inserts): string {
  return src
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block.split("\n");
      const insert = block.trim().match(/^\{\{([a-z-]+)\}\}$/);
      if (insert) {
        const make = ins.blocks[insert[1]];
        if (!make) throw new Error(`неизвестная вставка {{${insert[1]}}}`);
        return make();
      }
      if (block.startsWith("### ")) return `<h3>${inline(block.slice(4), ins)}</h3>`;
      if (block.startsWith("## ")) return `<h2>${inline(block.slice(3), ins)}</h2>`;
      if (lines.every((l) => l.startsWith("- ")))
        return `<ul>\n${lines.map((l) => `  <li>${inline(l.slice(2), ins)}</li>`).join("\n")}\n</ul>`;
      if (lines.every((l) => /^\d+\. /.test(l)))
        return `<ol>\n${lines.map((l) => `  <li>${inline(l.replace(/^\d+\. /, ""), ins)}</li>`).join("\n")}\n</ol>`;
      if (lines.every((l) => l.startsWith(">"))) {
        const body = lines.map((l) => l.replace(/^>\s?/, ""));
        const cite = body[body.length - 1].startsWith("— ") ? body.pop()!.slice(2) : "";
        return `<blockquote class="bl-quote">\n  <p>«${inline(body.join(" "), ins)}»</p>${
          cite ? `\n  <cite>${inline(cite, ins)}</cite>` : ""
        }\n</blockquote>`;
      }
      return `<p>${inline(lines.join(" "), ins)}</p>`;
    })
    .join("\n");
}
