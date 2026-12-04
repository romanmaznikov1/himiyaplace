/**
 * Блог: чтение статей (content/blog/*.md), проверки и данные для шаблонов.
 * Факты школы — цены, расписание, тренеры, контакты — только из src/lib/content.ts:
 * поменялись там — статьи пересоберутся с новыми значениями.
 */
import { BLOG, COACHES, NAV, PRICES, SINGLE_CLASS, TRIAL, WEEK, type Coach } from "../lib/content";
import { rub } from "../lib/utils";
import { esc, markdown, type Inserts } from "./markdown";

export const SITE = "https://himiyaplace.ru";
export const SITE_NAME = "Химия — школа танцев";
/** Превью ссылки по умолчанию — то же, что у главной (index.html). */
export const DEFAULT_OG = "/media/misc/og-cover.jpg";

/** Рубрики: порядок здесь — порядок разделов на странице блога. Ключ — якорь /blog/#key. */
export const CATEGORIES = {
  choice: "Выбор направления",
  start: "Если только начинаете",
  kids: "Детям и подросткам",
  studio: "Цены, расписание, студия",
  benefit: "Польза и результат",
  prep: "Подготовка к занятиям",
} as const;
export type Category = keyof typeof CATEGORIES;

export type Source = { file: string; text: string };

/** Автор статьи — тренер с фото: оно стоит в подписи статьи и в разметке Person. */
export type Author = Coach & { photo: NonNullable<Coach["photo"]> };
const hasPhoto = (c: Coach): c is Author => !!c.photo;

export type Post = {
  file: string;
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  category: Category;
  author: Author;
  date: string;
  updated: string;
  cta: string;
  related: string[];
  featured: number;
  words: number;
  minutes: number;
  /** тело статьи в HTML */
  html: string;
  ogImage: string;
};

/** Якоря главной, на которые можно ссылаться из статей: /#prices, /#schedule… */
const HOME_ANCHORS: string[] = [...NAV.map((n) => n.id), "schedule", "top"];

const MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
const DAYS_DATIVE: Record<string, string> = {
  Понедельник: "понедельникам",
  Вторник: "вторникам",
  Среда: "средам",
  Четверг: "четвергам",
  Пятница: "пятницам",
  Суббота: "субботам",
  Воскресенье: "воскресеньям",
};

export const postUrl = (p: Pick<Post, "slug">) => `/blog/${p.slug}/`;
export const formatDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
/** 1 статья · 2 статьи · 5 статей */
export const plural = (n: number, [one, few, many]: [string, string, string]) => {
  const d = n % 10;
  const h = n % 100;
  if (d === 1 && h !== 11) return one;
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
  return many;
};
const joinRu = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} и ${items[items.length - 1]}`;

/** Расписание недели из content.ts: «19:00 Girly Hip-Hop» → время и название группы. */
export const WEEK_ITEMS = WEEK.map(({ day, items }) => ({
  day,
  items: items.map((s) => {
    const i = s.indexOf(" ");
    return { time: s.slice(0, i), name: s.slice(i + 1) };
  }),
}));

/** «по понедельникам и средам в 18:00 и по пятницам в 19:00»; пусто, если таких групп нет. */
export function scheduleText(names: string[]): string {
  const byTime = new Map<string, string[]>();
  for (const { day, items } of WEEK_ITEMS) {
    for (const { time, name } of items) {
      if (!names.includes(name)) continue;
      const days = byTime.get(time) ?? [];
      if (!days.includes(day)) days.push(day);
      byTime.set(time, days);
    }
  }
  const phrases = [...byTime.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([time, days]) => `по ${joinRu(days.map((d) => DAYS_DATIVE[d] ?? d.toLowerCase()))} в ${time}`);
  return joinRu(phrases);
}

const scheduleWeekHtml = () =>
  `<div class="bl-week">\n${WEEK_ITEMS.map(
    ({ day, items }) =>
      `  <div class="bl-week-day"><p class="bl-week-name">${esc(day)}</p><ul>${items
        .map((i) => `<li><span>${esc(i.time)}</span> ${esc(i.name)}</li>`)
        .join("")}</ul></div>`,
  ).join(
    "\n",
  )}\n</div>\n<p class="bl-note">Расписание подтягивается с <a href="/#schedule">главной страницы</a> и всегда совпадает с ним.</p>`;

const pricesHtml = () =>
  `<div class="bl-table-wrap"><table class="bl-prices">
  <thead><tr><th scope="col">Вариант</th><th scope="col">Стоимость</th><th scope="col">За занятие</th></tr></thead>
  <tbody>
${PRICES.map(
  (p) =>
    `    <tr${p.featured ? ' class="is-featured"' : ""}><th scope="row">${p.count} ${esc(p.unit)}${
      p.badge ? ` <span class="bl-badge">${esc(p.badge)}</span>` : ""
    }</th><td>${rub(p.total)}</td><td>${rub(p.perClass)}</td></tr>`,
).join("\n")}
    <tr><th scope="row">Разовое занятие</th><td>${rub(SINGLE_CLASS)}</td><td>${rub(SINGLE_CLASS)}</td></tr>
    <tr class="is-trial"><th scope="row">Пробное занятие</th><td>${rub(TRIAL.price)}</td><td>1 занятие, ${TRIAL.minutes} мин</td></tr>
  </tbody>
</table></div>`;

/**
 * Читает и проверяет статьи. Все найденные ошибки собираются и бросаются одним исключением —
 * сборка сайта останавливается, пока статьи не согласованы с сайтом.
 * ogSlugs — у каких статей есть своя картинка /images/blog/<slug>.jpg (остальным — общая обложка).
 */
export function readPosts(sources: Source[], ogSlugs: string[]): { posts: Post[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const coachIds = COACHES.map((c) => c.id).join(", ");

  const raw = [...sources]
    .sort((a, b) => a.file.localeCompare(b.file))
    .map(({ file, text }) => {
      const match = text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      if (!match) throw new Error(`${file}: нет блока --- с метаданными`);
      const meta: Record<string, string> = Object.fromEntries(
        match[1].split("\n").map((line) => {
          const i = line.indexOf(":");
          return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
        }),
      );
      return { file, meta, body: match[2] };
    });

  const slugs = new Set(raw.map((r) => r.meta.slug));
  if (slugs.size !== raw.length) errors.push("Есть статьи с одинаковым slug");

  const posts = raw.map(({ file, meta, body }): Post => {
    for (const key of ["slug", "title", "seo_title", "description", "category", "author", "date", "cta"]) {
      if (!meta[key]) errors.push(`${file}: не заполнено поле ${key}`);
    }
    const category = meta.category as Category;
    if (!(category in CATEGORIES)) errors.push(`${file}: неизвестная рубрика ${meta.category}`);
    const author = COACHES.find((c) => c.id === meta.author);
    if (!author) errors.push(`${file}: неизвестный автор ${meta.author} (в content.ts есть: ${coachIds})`);
    else if (!hasPhoto(author)) errors.push(`${file}: у автора ${meta.author} ещё нет фото в content.ts — выберите другого`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date ?? "")) errors.push(`${file}: дата не в виде ГГГГ-ММ-ДД`);

    const description = meta.description ?? "";
    const seoTitle = meta.seo_title ?? "";
    if (description.length > 160) warnings.push(`${file}: description ${description.length} символов (лучше ≤ 160)`);
    if (`${seoTitle} | Химия`.length > 65) warnings.push(`${file}: title ${seoTitle.length + 8} символов (лучше ≤ 65)`);

    const related = (meta.related ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    for (const r of related) if (!slugs.has(r)) errors.push(`${file}: related — нет статьи ${r}`);
    for (const [, slug] of body.matchAll(/\]\(\/blog\/([^/)]+)\/\)/g)) {
      if (!slugs.has(slug)) errors.push(`${file}: ссылка на несуществующую статью /blog/${slug}/`);
    }
    // ссылки на главную: якорь должен существовать на новом сайте
    for (const [, href] of body.matchAll(/\]\((\/(?!blog\/)[^)\s]*)\)/g)) {
      const anchor = href.match(/^\/#([\w-]+)$/)?.[1];
      if (href !== "/" && (!anchor || !HOME_ANCHORS.includes(anchor)))
        errors.push(`${file}: ссылка ${href} — на главной нет такого раздела (есть: ${HOME_ANCHORS.join(", ")})`);
    }

    const inserts: Inserts = {
      schedule: (names) => {
        const text = scheduleText(names);
        if (!text) errors.push(`${file}: в расписании нет занятий «${names.join(" | ")}» — обновите статью или WEEK в content.ts`);
        return text;
      },
      blocks: { prices: pricesHtml, "schedule-week": scheduleWeekHtml },
    };
    let html = "";
    try {
      html = markdown(body, inserts);
    } catch (e) {
      errors.push(`${file}: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (html.includes("{{")) errors.push(`${file}: осталась нераскрытая вставка {{…}}`);

    const words = body.replace(/\{\{[^}]+\}\}/g, "").split(/\s+/).filter(Boolean).length;
    return {
      file,
      slug: meta.slug ?? "",
      title: meta.title ?? "",
      seoTitle,
      description,
      category,
      // с ошибкой выше сборка всё равно остановится — запасной автор только для типов
      author: author && hasPhoto(author) ? author : COACHES.filter(hasPhoto)[0],
      date: meta.date ?? "",
      updated: meta.updated || meta.date || "",
      cta: meta.cta ?? "",
      related,
      featured: meta.featured ? Number(meta.featured) : 0,
      words,
      minutes: Math.max(2, Math.round(words / 170)),
      html,
      ogImage: ogSlugs.includes(meta.slug ?? "") ? `/images/blog/${meta.slug}.jpg` : DEFAULT_OG,
    };
  });

  // ссылки на статьи с главной (content.ts → BLOG.posts) должны вести на существующие страницы
  for (const link of BLOG.posts) {
    const slug = link.url.match(/^\/blog\/([^/]+)\/$/)?.[1];
    if (!slug || !slugs.has(slug)) errors.push(`content.ts → BLOG.posts: нет статьи ${link.url}`);
  }

  if (errors.length) throw new Error(`Блог не собран:\n  ${errors.join("\n  ")}`);
  return { posts, warnings };
}
