/**
 * Шаблоны страниц блога: общая оболочка (шапка, подвал, мета-теги), статья и главная блога.
 * Статический HTML без скриптов; оформление — src/blog/blog.css, язык тот же, что у главной
 * (DESIGN.md): гротеск-капс, наклейки с жёсткой тенью, рваная бумага, лента, шевроны.
 */
import { BLOG, CONTACTS, MEDIA, NAV, TRIAL, type Coach } from "../lib/content";
import { ty } from "../lib/typograph";
import { rub } from "../lib/utils";
import { CATEGORIES, DEFAULT_OG, SITE, SITE_NAME, formatDate, plural, postUrl, type Author, type Category, type Post } from "./data";
import { esc, inline, keepHyphens, type Inserts } from "./markdown";
import { ICONS, chevrons } from "./ui";

export type Shell = {
  /** адрес стилей блога: /assets/blog-<хэш>.css в сборке, /blog/blog.css в dev */
  cssHref: string;
  /** год в подписи подвала */
  year: number;
};

const ARTICLES: [string, string, string] = ["статья", "статьи", "статей"];
/** Строчная разметка без вставок расписания — для подписи к кнопкам записи (поле cta). */
const PLAIN: Inserts = { schedule: () => "", blocks: {} };
const TRIAL_PRICE = rub(TRIAL.price);
/** Цена для крупного набора: «350» гротеском, знак рубля — отдельным элементом (см. .bl-rub в blog.css). */
const TRIAL_PRICE_BIG = `${TRIAL.price.toLocaleString("ru-RU").replace(/\s/g, "\u00A0")}<span class="bl-rub">₽</span>`;
const replyTime = CONTACTS.replyTime.charAt(0).toUpperCase() + CONTACTS.replyTime.slice(1);

const jsonLd = (data: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

/** Тот же счётчик и те же условия, что в index.html: только боевой домен и после загрузки страницы. */
const METRIKA = `<script>
(function () {
  if (!/(^|\\.)himiyaplace\\.ru$/.test(location.hostname)) return;
  var ID = 112752949;
  var start = function () {
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      for (var j = 0; j < document.scripts.length; j++) { if (document.scripts[j].src === r) return; }
      k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, "script", "https://mc.yandex.ru/metrika/tag.js?id=" + ID, "ym");
    ym(ID, "init", { ssr: true, webvisor: true, clickmap: true, ecommerce: "dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce: true, trackLinks: true });
  };
  var idle = function () { (window.requestIdleCallback || function (cb) { setTimeout(cb, 1200); })(start, { timeout: 4000 }); };
  if (document.readyState === "complete") idle(); else window.addEventListener("load", idle, { once: true });
})();
</script>
<noscript><div><img src="https://mc.yandex.ru/watch/112752949" style="position:absolute; left:-9999px" alt="" /></div></noscript>`;

const PUBLISHER = {
  "@type": "Organization",
  "@id": `${SITE}/#school`,
  name: SITE_NAME,
  url: `${SITE}/`,
  logo: { "@type": "ImageObject", url: `${SITE}/icons/icon-512.png` },
};

const breadcrumbs = (items: [name: string, url: string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${url}` })),
});

/** Должность автора для подписи: у основателя — как на главной, остальным добавляем «Тренер». */
const authorRole = (c: Coach) => (c.role.startsWith("Основатель") ? c.role : `Тренер · ${c.role}`);

const coachPicture = (c: Author, cls: string, alt: string, lazy: boolean) =>
  `<picture><source type="image/webp" srcset="${c.photo.webp560}" /><img class="${cls}" src="${c.photo.jpg}" width="1000" height="1250" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ""} decoding="async" /></picture>`;

const logo = (cls: string, lazy = false) =>
  `<a class="${cls}" href="/" aria-label="Химия — на главную"><picture><source type="image/webp" srcset="${MEDIA.logoFlat.w240} 240w, ${MEDIA.logoFlat.w640} 640w" sizes="104px" /><img src="${MEDIA.logoFlat.smallPng}" width="1551" height="845" alt=""${lazy ? ' loading="lazy"' : ""} decoding="async" /></picture></a>`;

/** Разделы главной + блог. На страницах блога «Блог» стоит первым: в узкой шапке ряд прокручивается вбок. */
const sections = (current: boolean) =>
  [
    `<a class="is-here" href="${BLOG.url}"${current ? ' aria-current="page"' : ""}>${BLOG.label}</a>`,
    ...NAV.map((n) => `<a href="/#${n.id}">${esc(n.label)}</a>`),
  ].join("");

const signupButtons = () => `<div class="bl-cta-actions">
        <a class="bl-btn bl-btn--cobalt" href="${CONTACTS.telegram.url}" target="_blank" rel="noopener noreferrer">${ICONS.telegram}<span>Записаться в Telegram</span></a>
        <a class="bl-btn bl-btn--ink" style="--tilt:1.5deg" href="${CONTACTS.phone.tel}">${ICONS.phone}<span>${esc(CONTACTS.phone.display)}</span></a>
      </div>`;

/** Плашка записи на пробное: в статье — справа от текста (на телефоне под ним), на главной блога — в конце. */
const cta = (text: string, cls = "") => `<aside class="bl-cta${cls}" aria-label="Запись на пробное занятие">
      <p class="bl-cta-kicker">Пробное занятие <span class="bl-vh">—</span> <b>${TRIAL_PRICE_BIG}</b></p>
      <p class="bl-cta-text">${text}</p>
      ${signupButtons()}
      <p class="bl-cta-note">${esc(replyTime)} · ${esc(CONTACTS.city)}, ${esc(CONTACTS.address)}</p>
    </aside>`;

const tape = (items: string[]) => {
  const run = `<span>${items.map((t) => `${esc(t)}<i>✕</i>`).join("")}</span>`;
  // текст повторён 12 раз: петля сдвигает ленту ровно на половину, и эта половина (шесть повторов, ≈ 4600px)
  // должна быть шире самого широкого экрана, иначе в конце круга справа покажется пустота
  return `<div class="bl-tape" aria-hidden="true"><div class="bl-tape-run">${run.repeat(12)}</div></div>`;
};

type PageInput = {
  title: string;
  description: string;
  path: string;
  ogType?: "website" | "article";
  ogImage?: string;
  schema: unknown[];
  extraHead?: string;
  body: string;
  hub?: boolean;
};

function page(shell: Shell, { title, description, path, ogType = "website", ogImage = DEFAULT_OG, schema, extraHead = "", body, hub = false }: PageInput) {
  return `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#03060D" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <link rel="canonical" href="${SITE}${path}" />

  <link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48" />
  <link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />
  <link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png" />
  <link rel="manifest" href="/site.webmanifest" />

  <meta property="og:type" content="${ogType}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${SITE}${path}" />
  <meta property="og:site_name" content="${SITE_NAME}" />
  <meta property="og:locale" content="ru_RU" />
  <meta property="og:image" content="${SITE}${ogImage}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:image" content="${SITE}${ogImage}" />
${extraHead}
  <link rel="preload" as="font" type="font/woff2" href="/fonts/sofia-cyrillic.woff2" crossorigin />
  <link rel="preload" as="font" type="font/woff2" href="/fonts/inter-tight-cyrillic.woff2" crossorigin />
  <link rel="stylesheet" href="${shell.cssHref}" />

  ${schema.map(jsonLd).join("\n  ")}
</head>
<body>
  <a class="bl-skip" href="#content">К содержанию</a>
  <div class="bl-page${hub ? " bl-page--hub" : ""}">
    <header class="bl-top bl-wrap">
      ${logo("bl-logo")}
      <nav class="bl-nav" aria-label="Разделы сайта">${sections(hub)}</nav>
      <a class="bl-btn bl-btn--cobalt bl-btn--sm bl-top-cta" href="${CONTACTS.telegram.url}" target="_blank" rel="noopener noreferrer">${ICONS.telegram}<span>Пробное — ${TRIAL_PRICE}</span></a>
    </header>

${body}
  </div>

  <div class="bl-end">
    ${tape([BLOG.label, "Школа танцев «Химия»", `Пробное — ${TRIAL_PRICE}`, CONTACTS.city, CONTACTS.studio])}
    <footer class="bl-footer">
      <div class="bl-wrap">
        <div class="bl-footer-grid">
          <div class="bl-footer-brand">
            ${logo("bl-logo bl-logo--footer", true)}
            <p class="bl-footer-studio">${esc(CONTACTS.studio)}</p>
            <p class="bl-footer-addr">${esc(CONTACTS.city)}, ${esc(CONTACTS.address)}</p>
          </div>
          <nav class="bl-footer-nav" aria-label="Разделы сайта в подвале">
            <p class="bl-label">Разделы</p>
            <div class="bl-footer-links">${sections(hub)}</div>
          </nav>
          <div class="bl-footer-contact">
            <p class="bl-label">Связь</p>
            <ul>
              <li><a class="bl-footer-big" href="${CONTACTS.telegram.url}" target="_blank" rel="noopener noreferrer">${esc(CONTACTS.telegram.handle)}</a></li>
              <li><a class="bl-footer-big" href="${CONTACTS.phone.tel}">${esc(CONTACTS.phone.display)}</a></li>
              <li><a class="bl-footer-map" href="${esc(CONTACTS.mapsUrl)}" target="_blank" rel="noopener noreferrer">Открыть в Яндекс Картах</a></li>
            </ul>
            <p class="bl-label bl-footer-reply">${esc(CONTACTS.replyTime)}</p>
          </div>
        </div>
        <p class="bl-footer-copy">© ${shell.year} ${SITE_NAME}, ${esc(CONTACTS.city)}</p>
      </div>
    </footer>
  </div>

${METRIKA}
</body>
</html>
`;
}

/**
 * Какие карточки в сетке занимают две колонки, чтобы последний ряд не оставался с дырой:
 * w3 — в три колонки (десктоп), w2 — в две (планшет). Пять карточек → первая широкая (2+1, 3),
 * четыре → первая и последняя (2+1, 1+2).
 */
const wideClass = (i: number, n: number) => {
  const w3 = n === 1 || (n % 3 === 2 && i === 0) || (n % 3 === 1 && (i === 0 || i === n - 1));
  const w2 = n % 2 === 1 && i === 0;
  return `${w3 ? " bl-card--w3" : ""}${w2 ? " bl-card--w2" : ""}`;
};

/** Карточка статьи. Наверху — рубрика (в «Читайте также») или автор (на главной блога, где рубрика — заголовок раздела). */
const postCard = (p: Post, top: "category" | "author", i: number, n: number) => `<a class="bl-card${wideClass(i, n)}" href="${postUrl(p)}">
          <span class="bl-card-top"><span>${esc(top === "category" ? CATEGORIES[p.category] : p.author.name)}</span><span class="bl-card-min">${p.minutes} мин</span></span>
          <h3 class="bl-card-title">${keepHyphens(esc(ty(p.title)))}</h3>
          <span class="bl-card-desc">${esc(ty(p.description))}</span>
          <span class="bl-card-more">Читать ${chevrons(3)}</span>
        </a>`;

/* ---------- Страница статьи ---------- */

export function articlePage(p: Post, posts: Post[], shell: Shell): string {
  const a = p.author;
  const role = authorRole(a);
  const category = CATEGORIES[p.category];
  const url = `${SITE}${postUrl(p)}`;
  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: p.title,
      description: p.description,
      image: `${SITE}${p.ogImage}`,
      datePublished: p.date,
      dateModified: p.updated,
      inLanguage: "ru",
      articleSection: category,
      wordCount: p.words,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      author: {
        "@type": "Person",
        name: a.name,
        jobTitle: role,
        image: `${SITE}${a.photo.jpg}`,
        url: `${SITE}/#coaches`,
        worksFor: { "@id": `${SITE}/#school` },
      },
      publisher: PUBLISHER,
    },
    breadcrumbs([
      ["Главная", "/"],
      [BLOG.label, BLOG.url],
      [p.title, postUrl(p)],
    ]),
  ];

  const related = p.related.map((slug) => posts.find((x) => x.slug === slug)).filter((x): x is Post => !!x);

  const body = `    <main id="content" class="bl-wrap bl-post">
      <nav class="bl-crumbs" aria-label="Навигационная цепочка">
        <a class="bl-crumb-home" href="/">Главная</a><span class="bl-crumb-home" aria-hidden="true">/</span><a href="${BLOG.url}">${BLOG.label}</a><span aria-hidden="true">/</span><a class="is-current" href="${BLOG.url}#${p.category}">${esc(category)}</a>
        <span class="bl-rule" aria-hidden="true"></span>${chevrons(6)}
      </nav>

      <article class="bl-article">
        <header class="bl-head">
          <h1 class="bl-title">${keepHyphens(esc(ty(p.title)))}</h1>
          <div class="bl-byline">
            <div class="bl-byline-who">
              ${coachPicture(a, "bl-byline-photo", "", false)}
              <p><strong>${esc(a.name)}</strong><span>${esc(role)}</span></p>
            </div>
            <p class="bl-byline-when"><time datetime="${p.date}">${formatDate(p.date)}</time><span aria-hidden="true">✕</span><span>${p.minutes} мин чтения</span></p>
          </div>
        </header>

        <div class="bl-layout">
          <div class="bl-prose">
${p.html}
          </div>

          ${cta(inline(p.cta, PLAIN))}

          <section class="bl-author" aria-label="Об авторе">
            ${coachPicture(a, "bl-author-photo", a.name, true)}
            <div>
              <p class="bl-label">Автор</p>
              <p class="bl-author-name">${esc(a.name)}</p>
              <p class="bl-label bl-author-role">${esc(role)}</p>
              <p class="bl-author-bio">${esc(a.short)} <a href="/#coaches">Все тренеры</a></p>
            </div>
          </section>
        </div>
      </article>
${
  related.length
    ? `
      <section class="bl-related" aria-labelledby="related-title">
        <div class="bl-section-head">
          <h2 id="related-title" class="bl-h2">Читайте также</h2>
          <a class="bl-all" href="${BLOG.url}">Все статьи ${chevrons(3)}</a>
        </div>
        <div class="bl-grid">
        ${related.map((r, i) => postCard(r, "category", i, related.length)).join("\n        ")}
        </div>
      </section>`
    : ""
}
    </main>`;

  return page(shell, {
    title: `${p.seoTitle} | Химия`,
    description: p.description,
    path: postUrl(p),
    ogType: "article",
    ogImage: p.ogImage,
    schema,
    body,
    extraHead: `  <meta property="article:published_time" content="${p.date}" />
  <meta property="article:modified_time" content="${p.updated}" />
  <meta property="article:section" content="${esc(category)}" />`,
  });
}

/* ---------- Главная блога ---------- */

export function hubPage(posts: Post[], shell: Shell): string {
  const title = "Блог школы танцев «Химия» — советы новичкам и родителям";
  const description =
    "Статьи школы танцев «Химия» в Ставрополе: как выбрать направление, что надеть на первое занятие, цены, расписание и советы родителям.";
  const groups = (Object.keys(CATEGORIES) as Category[])
    .map((key) => ({ key, label: CATEGORIES[key], list: posts.filter((p) => p.category === key) }))
    .filter((g) => g.list.length);
  const total = `${posts.length} ${plural(posts.length, ARTICLES)}`;

  const body = `    <main id="content" class="bl-wrap bl-hub">
      <nav class="bl-crumbs" aria-label="Навигационная цепочка">
        <a href="/">Главная</a><span aria-hidden="true">/</span><span class="is-current" aria-current="page">${BLOG.label}</span>
        <span class="bl-rule" aria-hidden="true"></span>${chevrons(6)}
      </nav>
      <header class="bl-hub-head">
        <h1 class="bl-hub-title"><b>Блог</b> <span>школы танцев «Химия»</span></h1>
        <div class="bl-hub-intro">
          <p class="bl-hub-lead">${ty("Честно о танцах для тех, кто только собирается начать: как выбрать направление, чего ждать от первого занятия, сколько это стоит и как помочь ребёнку найти свой стиль.")}</p>
          <p class="bl-label bl-hub-count">${total} · ${groups.length} ${plural(groups.length, ["рубрика", "рубрики", "рубрик"])}</p>
        </div>
        <div class="bl-chips">
          ${groups.map((g) => `<a href="#${g.key}">${esc(g.label)}<span>${g.list.length}</span></a>`).join("\n          ")}
        </div>
      </header>
${groups
  .map(
    (g, i) => `
      <section class="bl-group" id="${g.key}" aria-labelledby="${g.key}-title">
        <div class="bl-group-head">
          <span class="bl-group-num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
          <h2 id="${g.key}-title" class="bl-h2">${esc(g.label)}</h2>
          <span class="bl-label bl-group-count">${g.list.length} ${plural(g.list.length, ARTICLES)}</span>
        </div>
        <div class="bl-grid">
        ${g.list.map((p, i) => postCard(p, "author", i, g.list.length)).join("\n        ")}
        </div>
      </section>`,
  )
  .join("\n")}

      ${cta(
        ty(
          `Лучше один раз попробовать, чем прочитать ${posts.length} ${plural(posts.length, ["статью", "статьи", "статей"])}. Тренер подберёт направление и группу по уровню.`,
        ),
        " bl-cta--wide",
      )}
    </main>`;

  const schema = [
    {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Блог школы танцев «Химия»",
      url: `${SITE}${BLOG.url}`,
      inLanguage: "ru",
      publisher: PUBLISHER,
      blogPost: posts.map((p) => ({
        "@type": "BlogPosting",
        headline: p.title,
        url: `${SITE}${postUrl(p)}`,
        datePublished: p.date,
      })),
    },
    breadcrumbs([
      ["Главная", "/"],
      [BLOG.label, BLOG.url],
    ]),
  ];

  return page(shell, { title, description, path: BLOG.url, schema, body, hub: true });
}

/* ---------- sitemap.xml ---------- */

export function sitemap(posts: Post[]): string {
  const latest = posts.map((p) => p.updated).sort().at(-1) ?? "";
  const urls: [path: string, lastmod: string][] = [
    ["/", latest],
    [BLOG.url, latest],
    ...posts.map((p): [string, string] => [postUrl(p), p.updated]),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    ([path, lastmod]) => `  <url>
    <loc>${SITE}${path}</loc>
    <lastmod>${lastmod}</lastmod>
  </url>`,
  )
  .join("\n")}
</urlset>
`;
}
