import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import { defineConfig, runnerImport, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Статическая копия контента в #root при сборке — для поисковиков без JS (Яндекс) и как
 * no-JS-фолбэк (src/lib/seo-markup.ts). Приложение (createRoot) заменяет её при монтировании.
 * Только для build; модуль грузится через runnerImport, чтобы content.ts не стал зависимостью
 * конфига (иначе dev-сервер перезапускался бы на каждую правку текста).
 */
function seoStatic(): Plugin {
  return {
    name: "himiya:seo-static",
    apply: "build",
    async transformIndexHtml(html) {
      const { module } = await runnerImport<typeof import("./src/lib/seo-markup")>(
        fileURLToPath(new URL("./src/lib/seo-markup.ts", import.meta.url)),
        { configFile: false, logLevel: "error" },
      );
      return html.replace("<!--seo-static-->", module.seoMarkup());
    },
  };
}

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Адрес стилей блога в dev; в сборке файл получает хэш в имени (assets/blog-….css). */
const BLOG_DEV_CSS = "/blog/blog.css";

/** Без комментариев и лишних пробелов. Строки и data-URI в blog.css переносов и «/*» не содержат. */
const minifyCss = (css: string) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{};,])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();

/**
 * Блог: статьи content/blog/*.md → статические страницы /blog/ и /blog/<slug>/ + sitemap.xml
 * (шаблоны и проверки — src/blog/build.ts). В сборке страницы кладутся в dist рядом с приложением,
 * в dev отдаются на лету: правка статьи, шаблона или стилей видна после обновления страницы.
 * Модуль грузится через runnerImport — как у seoStatic, чтобы content.ts не стал зависимостью конфига.
 */
function blogStatic(): Plugin {
  const load = async () => {
    const { module } = await runnerImport<typeof import("./src/blog/build")>(at("./src/blog/build.ts"), {
      configFile: false,
      logLevel: "error",
      // общий набор (src/components/ui), из которого блог берёт иконки и рваные края, импортирует через «@/»
      resolve: { alias: { "@": at("./src") } },
    });
    const dir = at("./content/blog");
    const sources = readdirSync(dir)
      .filter((file) => file.endsWith(".md"))
      .map((file) => ({ file, text: readFileSync(`${dir}/${file}`, "utf8") }));
    const ogDir = at("./public/images/blog");
    const ogSlugs = existsSync(ogDir)
      ? readdirSync(ogDir)
          .filter((file) => file.endsWith(".jpg"))
          .map((file) => file.slice(0, -4))
      : [];
    const css = module.blogCss(readFileSync(at("./src/blog/blog.css"), "utf8"));
    const build = (cssHref: string) => module.buildBlog({ sources, ogSlugs, cssHref, year: new Date().getFullYear() });
    return { css, build };
  };

  return {
    name: "himiya:blog",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? "").split(/[?#]/)[0];
        if (path !== "/sitemap.xml" && path !== "/blog" && !path.startsWith("/blog/")) return next();
        try {
          const { css, build } = await load();
          const send = (type: string, body: string) => {
            res.statusCode = 200;
            res.setHeader("Content-Type", `${type}; charset=utf-8`);
            res.setHeader("Cache-Control", "no-store");
            res.end(body);
          };
          if (path === BLOG_DEV_CSS) return send("text/css", css);
          const out = build(BLOG_DEV_CSS);
          if (path === "/sitemap.xml") return send("application/xml", out.sitemap);
          const html = out.pages[`${path.replace(/^\/|\/$/g, "")}/index.html`];
          return html ? send("text/html", html) : next();
        } catch (e) {
          next(e);
        }
      });
    },
    async generateBundle() {
      const { css, build } = await load();
      const cssFile = this.emitFile({ type: "asset", name: "blog.css", source: minifyCss(css) });
      const out = build(`/${this.getFileName(cssFile)}`);
      for (const [fileName, source] of Object.entries(out.pages)) this.emitFile({ type: "asset", fileName, source });
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: out.sitemap });
      for (const warning of out.warnings) this.warn(warning);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), seoStatic(), blogStatic()],
  resolve: {
    alias: { "@": at("./src") },
  },
  server: { port: 5173, strictPort: true },
});
