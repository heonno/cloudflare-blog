import { escapeAttr, escapeHtml } from "./markdown.js";

export function renderLayout({ site, title, description, canonical, content, extraHead = "" }) {
  const currentYear = new Date().getFullYear();
  const desc = description || site.description || "";

  return `<!doctype html>
<html lang="${escapeAttr(site.language || "zh-CN")}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeAttr(desc)}">
    <link rel="canonical" href="${escapeAttr(canonical)}">
    <link rel="stylesheet" href="/assets/styles.css">
    <link rel="alternate" type="application/rss+xml" title="${escapeAttr(site.title)}" href="/rss.xml">
    <meta property="og:title" content="${escapeAttr(title)}">
    <meta property="og:description" content="${escapeAttr(desc)}">
    <meta property="og:type" content="article">
    ${extraHead}
  </head>
  <body>
    <div class="page">
      <header>
        <div>
          <div class="brand"><a href="/">${escapeHtml(site.title)}</a></div>
          <div class="tagline">${escapeHtml(site.description)}</div>
        </div>
        <div class="meta">${escapeHtml(site.author)}</div>
      </header>
      ${content}
      <footer>
        (c) ${currentYear} ${escapeHtml(site.author || site.title)}。构建于 Cloudflare Pages。
      </footer>
    </div>
  </body>
</html>`;
}

export function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function buildUrl(base, pathname) {
  if (!base) return pathname;
  const trimmed = base.replace(/\/+$/, "");
  const pathValue = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${trimmed}${pathValue}`;
}

export function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...(init.headers || {}),
    },
  });
}
