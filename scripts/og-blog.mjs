/**
 * Картинки превью ссылок для статей блога — public/images/blog/<slug>.jpg, 1200×630.
 * Шаблон тот же, что у прежнего сайта (tools/build-blog.mjs --og). Заголовок статьи зашит в картинку:
 * сменили title — перерисуйте её.
 *
 *   node scripts/og-blog.mjs kakoy-tanec-vybrat hiphop-ili-hiphop-horeo
 *
 * Системный Google Chrome + puppeteer-core, как у scripts/shot.mjs. Шрифты Manrope и Unbounded — с Google Fonts
 * (нужен интернет): их заранее качает curl и вшивает в страницу, так рендер не зависит от сети внутри Chrome.
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = new URL("..", import.meta.url).pathname;
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

// рубрики и цена пробного — из исходников сайта, чтобы не расходились
const CATEGORIES = Object.fromEntries(
  [...readFileSync(join(ROOT, "src/blog/data.ts"), "utf8").match(/CATEGORIES = \{([^}]+)\}/)[1].matchAll(/(\w+): "([^"]+)"/g)].map(
    (m) => [m[1], m[2]],
  ),
);
const TRIAL = readFileSync(join(ROOT, "src/lib/content.ts"), "utf8").match(/TRIAL = \{\s*price: (\d+)/)[1];

const FONTS = "https://fonts.googleapis.com/css2?family=Manrope:wght@500;700&family=Unbounded:wght@500;700&display=block";
// fonts.gstatic.com иногда отдаёт файл рывками — с повторами и запасом по времени
const get = (url) =>
  execFileSync("curl", ["-sfL", "--retry", "4", "--retry-all-errors", "--max-time", "120", url], { maxBuffer: 64 * 1024 * 1024 });
const fontCss = () => {
  let css = get(FONTS).toString();
  for (const url of new Set(css.match(/https:\/\/fonts\.gstatic\.com\/[^)\s]+/g) ?? [])) {
    const type = url.endsWith(".woff2") ? "woff2" : url.endsWith(".woff") ? "woff" : "ttf";
    css = css.split(url).join(`data:font/${type};base64,${get(url).toString("base64")}`);
  }
  return css;
};

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** Заголовок без висячих предлогов и без переноса по дефису («Hip-|Hop»). */
const titleHtml = (s) =>
  esc(s)
    .replace(/(?<=^|\s)([а-яёa-z]{1,2})\s/giu, "$1\u00A0")
    .replace(/[^\s]*-[^\s]*/g, (w) => `<span style="white-space:nowrap">${w}</span>`);

const posts = readdirSync(join(ROOT, "content/blog"))
  .filter((file) => file.endsWith(".md"))
  .map((file) => {
    const text = readFileSync(join(ROOT, "content/blog", file), "utf8");
    const field = (key) => text.match(new RegExp(`^${key}: (.+)$`, "m"))?.[1].trim();
    return { slug: field("slug"), title: field("title"), category: field("category") };
  });

const template = (p, fonts) => `<!doctype html><html lang="ru"><head><meta charset="utf-8">
<style>${fonts}</style>
<style>
  *{margin:0;box-sizing:border-box}
  body{width:1200px;height:630px;overflow:hidden;font-family:Manrope,sans-serif;color:#f0f7ff;
    background:radial-gradient(700px 500px at 0% 0%,rgba(100,181,246,.35),transparent),
               radial-gradient(700px 500px at 100% 100%,rgba(33,150,243,.35),transparent),#0a1929;
    padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between}
  .top{display:flex;justify-content:space-between;align-items:center}
  .logo{font-family:Unbounded,sans-serif;font-weight:700;font-size:40px;text-shadow:0 0 24px rgba(100,181,246,.6),0 0 42px rgba(33,150,243,.4)}
  .cat{font-size:24px;font-weight:700;color:#90caf9;border:2px solid rgba(144,202,249,.5);border-radius:999px;padding:10px 24px}
  h1{font-family:Unbounded,sans-serif;font-weight:700;letter-spacing:-.02em;line-height:1.18;font-size:${p.title.length > 70 ? 50 : 58}px;max-width:1040px}
  .bottom{display:flex;justify-content:space-between;align-items:center;font-size:26px;color:rgba(240,247,255,.75)}
  .trial{color:#fff;font-weight:700;background:linear-gradient(135deg,#64b5f6,#2196f3);border-radius:999px;padding:14px 30px;box-shadow:0 0 24px rgba(100,181,246,.6)}
</style></head><body>
  <div class="top"><div class="logo">Химия</div><div class="cat">${esc(CATEGORIES[p.category])}</div></div>
  <h1>${titleHtml(p.title)}</h1>
  <div class="bottom"><span>Школа танцев · Ставрополь · himiyaplace.ru</span><span class="trial">Пробное — ${TRIAL} ₽</span></div>
</body></html>`;

const slugs = process.argv.slice(2);
if (!slugs.length) {
  console.error("Укажите slug статей: node scripts/og-blog.mjs <slug> [<slug> …]");
  process.exit(1);
}
for (const slug of slugs) {
  const p = posts.find((x) => x.slug === slug);
  if (!p) throw new Error(`нет статьи со slug ${slug}`);
  if (!CATEGORIES[p.category]) throw new Error(`${slug}: неизвестная рубрика ${p.category}`);
}

const fonts = fontCss();
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--hide-scrollbars"] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
  for (const slug of slugs) {
    await page.setContent(template(posts.find((x) => x.slug === slug), fonts), { waitUntil: "load" });
    // без шрифтов заголовок уйдёт в системный и картинка будет не в стиле остальных — лучше остановиться
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check("700 58px Unbounded") && document.fonts.check("700 24px Manrope");
    });
    if (!loaded) throw new Error("шрифты Unbounded/Manrope не подхватились");
    await page.screenshot({ path: join(ROOT, "public/images/blog", `${slug}.jpg`), type: "jpeg", quality: 82 });
    console.log(`✓ public/images/blog/${slug}.jpg`);
  }
} finally {
  await browser.close();
}
