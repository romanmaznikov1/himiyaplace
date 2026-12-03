/**
 * Сборка блога: статьи content/blog/*.md → статические страницы /blog/ и /blog/<slug>/ + sitemap.xml.
 * Вызывается из vite.config.ts (плагин blogStatic): при `vite build` страницы попадают в dist,
 * в dev отдаются тем же кодом на лету. Чистая функция — файлы читает и пишет плагин.
 *
 * Новая статья: файл content/blog/NN-slug.md с шапкой (slug, title, seo_title, description, category,
 * author — id тренера из content.ts, date, cta; по желанию related, updated, featured) и текстом
 * в разметке из markdown.ts. Картинка для превью ссылки — public/images/blog/<slug>.jpg (1200×630).
 */
import { readPosts, type Source } from "./data";
import { articlePage, hubPage, sitemap, type Shell } from "./templates";
import { blogShapes } from "./ui";

export type BlogInput = Shell & {
  sources: Source[];
  /** slug-и статей, у которых есть своя картинка превью в public/images/blog */
  ogSlugs: string[];
};

export type BlogOutput = {
  /** «blog/index.html», «blog/<slug>/index.html» → HTML */
  pages: Record<string, string>;
  sitemap: string;
  warnings: string[];
};

export function buildBlog({ sources, ogSlugs, ...shell }: BlogInput): BlogOutput {
  const { posts, warnings } = readPosts(sources, ogSlugs);
  const pages: Record<string, string> = { "blog/index.html": hubPage(posts, shell) };
  for (const p of posts) pages[`blog/${p.slug}/index.html`] = articlePage(p, posts, shell);
  return { pages, sitemap: sitemap(posts), warnings };
}

/** Стили блога: blog.css + формы рваных краёв из общего набора сайта. */
export const blogCss = (source: string) => `${source}\n${blogShapes()}\n`;
