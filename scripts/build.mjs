import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, "content");
const POSTS_DIR = path.join(CONTENT_DIR, "posts");
const HOME_FILE = path.join(CONTENT_DIR, "home.md");
const PUBLIC_DIR = path.join(ROOT, "public");
const DIST_DIR = path.join(ROOT, "dist");

export async function build() {
  const site = await readSiteConfig();
  const home = await readHomeContent(site);

  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await ensureDir(DIST_DIR);
  await copyDir(PUBLIC_DIR, DIST_DIR);

  const posts = await loadPosts(site);
  await writeIndex(posts, site, home);
  await writePosts(posts, site);
  await writeRss(posts, site);
  await writeSitemap(posts, site);
  await writeRobots(site);
}

async function readSiteConfig() {
  const filePath = path.join(CONTENT_DIR, "site.json");
  const raw = await fs.readFile(filePath, "utf8");
  const config = JSON.parse(raw);
  return {
    title: config.title || "Blog",
    description: config.description || "",
    url: config.url || "",
    author: config.author || "",
    language: config.language || "en",
  };
}

async function readHomeContent(site) {
  const fallback = `# ${site.title}

${site.description || "在这里记录你的学习、开发和生活笔记。"}
`;

  const raw = await fs.readFile(HOME_FILE, "utf8").catch(() => fallback);
  return renderMarkdown(raw.trim());
}

async function loadPosts(site) {
  const entries = await fs.readdir(POSTS_DIR, { withFileTypes: true }).catch(() => []);
  const posts = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
    const filePath = path.join(POSTS_DIR, entry.name);
    const raw = await fs.readFile(filePath, "utf8");
    const { data, body } = parseFrontMatter(raw);
    const filenameBase = entry.name.replace(/\.md$/, "");
    const inferredDate = parseDateFromFilename(filenameBase);
    const date = parseDate(data.date) || inferredDate || new Date();
    const slug = data.slug ? slugify(data.slug) : slugify(filenameBase.replace(/^\d{4}-\d{2}-\d{2}-/, ""));
    const html = renderMarkdown(body);
    const summary = data.summary || excerptFromMarkdown(body);

    posts.push({
      title: data.title || "Untitled Post",
      date,
      slug,
      html,
      summary,
      tags: normalizeTags(data.tags),
      source: entry.name,
    });
  }

  posts.sort((a, b) => b.date - a.date);
  return posts;
}

async function writeIndex(posts, site, homeHtml) {
  const tags = collectTags(posts, site.language);
  const cards = posts.map((post) => {
    const dateLabel = formatDate(post.date);
    const tagMarkup = renderTagList(post.tags);
    return `
      <article class="card">
        <div class="card-meta">
          <div class="meta">${dateLabel}</div>
          ${tagMarkup}
        </div>
        <h2><a href="/posts/${post.slug}/">${escapeHtml(post.title)}</a></h2>
        <p>${escapeHtml(post.summary)}</p>
      </article>
    `;
  }).join("");

  const tagCloud = tags.length ? `
    <section class="tag-cloud">
      ${tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
    </section>
  ` : "";

  const content = `
    <section class="hero">
      <div class="hero-copy">${homeHtml}</div>
      <aside class="hero-panel">
        <div class="hero-stat">
          <strong>${posts.length}</strong>
          <span>篇公开笔记</span>
        </div>
        <div class="hero-stat">
          <strong>${tags.length}</strong>
          <span>个标签</span>
        </div>
        <a class="feed-link" href="/rss.xml">订阅 RSS</a>
      </aside>
    </section>
    <section class="section-heading">
      <div>
        <h2>最近更新</h2>
        <p>所有内容都来自 <code>content/posts/*.md</code>，适合把博客当作长期笔记库。</p>
      </div>
      <div class="meta">${posts.length ? `最近一篇：${formatDate(posts[0].date)}` : "还没有文章"}</div>
    </section>
    ${tagCloud}
    <section class="grid">
      ${cards || `<article class="empty-card">还没有笔记。先在 <code>content/posts/</code> 里新建一个 Markdown 文件。</article>`}
    </section>
  `;

  const html = renderLayout({
    site,
    title: site.title,
    description: site.description,
    canonical: buildUrl(site.url, "/"),
    content,
  });

  await fs.writeFile(path.join(DIST_DIR, "index.html"), html, "utf8");
}

async function writePosts(posts, site) {
  for (const post of posts) {
    const postDir = path.join(DIST_DIR, "posts", post.slug);
    await ensureDir(postDir);
    const dateLabel = formatDate(post.date);
    const tags = renderTagList(post.tags);

    const content = `
      <nav class="post-nav">
        <a href="/">返回首页</a>
      </nav>
      <article class="post">
        <h1>${escapeHtml(post.title)}</h1>
        <div class="post-meta">
          <div class="meta">${dateLabel}</div>
          ${tags}
        </div>
        ${post.html}
      </article>
    `;

    const html = renderLayout({
      site,
      title: `${post.title} | ${site.title}`,
      description: post.summary,
      canonical: buildUrl(site.url, `/posts/${post.slug}/`),
      content,
    });

    await fs.writeFile(path.join(postDir, "index.html"), html, "utf8");
  }
}

async function writeRss(posts, site) {
  if (!site.url) return;
  const baseUrl = site.url.replace(/\/+$/, "");
  const items = posts.map((post) => {
    const url = `${baseUrl}/posts/${post.slug}/`;
    return `
      <item>
        <title>${escapeXml(post.title)}</title>
        <link>${url}</link>
        <guid>${url}</guid>
        <pubDate>${post.date.toUTCString()}</pubDate>
        <description>${escapeXml(post.summary)}</description>
      </item>
    `;
  }).join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeXml(site.title)}</title>
    <link>${baseUrl}</link>
    <description>${escapeXml(site.description)}</description>
    ${items}
  </channel>
</rss>`;

  await fs.writeFile(path.join(DIST_DIR, "rss.xml"), xml, "utf8");
}

async function writeSitemap(posts, site) {
  if (!site.url) return;
  const baseUrl = site.url.replace(/\/+$/, "");
  const urls = [
    { loc: `${baseUrl}/`, lastmod: new Date().toISOString() },
    ...posts.map((post) => ({
      loc: `${baseUrl}/posts/${post.slug}/`,
      lastmod: post.date.toISOString(),
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${urls.map((item) => `
    <url>
      <loc>${item.loc}</loc>
      <lastmod>${item.lastmod}</lastmod>
    </url>
  `).join("")}
</urlset>`;

  await fs.writeFile(path.join(DIST_DIR, "sitemap.xml"), xml, "utf8");
}

async function writeRobots(site) {
  if (!site.url) return;
  const baseUrl = site.url.replace(/\/+$/, "");
  const content = `User-agent: *
Allow: /

Sitemap: ${baseUrl}/sitemap.xml
`;
  await fs.writeFile(path.join(DIST_DIR, "robots.txt"), content, "utf8");
}

function renderLayout({ site, title, description, canonical, content }) {
  const currentYear = new Date().getFullYear();
  const desc = description || site.description || "";

  return `<!doctype html>
<html lang="${escapeAttr(site.language || "en")}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeAttr(desc)}">
    <link rel="canonical" href="${escapeAttr(canonical)}">
    <link rel="icon" type="image/svg+xml" href="/favicon.svg">
    <link rel="stylesheet" href="/assets/styles.css">
    <link rel="alternate" type="application/rss+xml" title="${escapeAttr(site.title)}" href="/rss.xml">
    <meta property="og:title" content="${escapeAttr(title)}">
    <meta property="og:description" content="${escapeAttr(desc)}">
    <meta property="og:type" content="website">
  </head>
  <body>
    <div class="page">
      <header class="site-header">
        <div class="site-heading">
          <div class="eyebrow">Cloudflare Pages</div>
          <div class="brand"><a href="/">${escapeHtml(site.title)}</a></div>
          <div class="tagline">${escapeHtml(site.description)}</div>
        </div>
        <nav class="site-nav">
          <a href="/">首页</a>
          <a href="/rss.xml">RSS</a>
        </nav>
      </header>
      ${content}
      <footer>
        (c) ${currentYear} ${escapeHtml(site.author || site.title)}。由 Markdown 生成并部署在 Cloudflare Pages。
      </footer>
    </div>
  </body>
</html>`;
}

function parseFrontMatter(raw) {
  if (!raw.startsWith("---")) return { data: {}, body: raw.trim() };
  const end = raw.indexOf("\n---", 3);
  if (end === -1) return { data: {}, body: raw.trim() };
  const fm = raw.slice(3, end).trim();
  const body = raw.slice(end + 4).trim();
  const data = {};

  for (const line of fm.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf(":");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    data[key] = parseValue(key, value);
  }

  return { data, body };
}

function parseValue(key, value) {
  if (!value) return "";
  const unquoted = stripQuotes(value);
  if (unquoted.startsWith("[") && unquoted.endsWith("]")) {
    return unquoted
      .slice(1, -1)
      .split(",")
      .map((item) => stripQuotes(item.trim()))
      .filter(Boolean);
  }
  if (key === "tags" || key === "categories") {
    return unquoted.split(",").map((item) => stripQuotes(item.trim())).filter(Boolean);
  }
  return unquoted;
}

function stripQuotes(value) {
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}

function parseDate(input) {
  if (!input || typeof input !== "string") return null;
  const match = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseDateFromFilename(name) {
  const match = name.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return parseDate(`${match[1]}-${match[2]}-${match[3]}`);
}

function formatDate(date) {
  const yyyy = String(date.getFullYear());
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function slugify(input) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-") || "post";
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function escapeXml(value) {
  return escapeHtml(value);
}

function renderMarkdown(md) {
  const lines = md.split(/\r?\n/);
  const blocks = [];
  let inCode = false;
  let listType = null;
  let codeLang = "";

  const closeList = () => {
    if (listType) {
      blocks.push(`</${listType}>`);
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (line.startsWith("```")) {
      if (!inCode) {
        inCode = true;
        codeLang = line.slice(3).trim();
        closeList();
        const className = codeLang ? ` class="language-${escapeAttr(codeLang)}"` : "";
        blocks.push(`<pre><code${className}>`);
      } else {
        inCode = false;
        blocks.push("</code></pre>");
      }
      continue;
    }

    if (inCode) {
      blocks.push(`${escapeHtml(rawLine)}\n`);
      continue;
    }

    const bulletMatch = line.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      if (listType !== "ul") {
        closeList();
        blocks.push("<ul>");
        listType = "ul";
      }
      blocks.push(`<li>${renderInline(bulletMatch[1])}</li>`);
      continue;
    }

    const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
    if (orderedMatch) {
      if (listType !== "ol") {
        closeList();
        blocks.push("<ol>");
        listType = "ol";
      }
      blocks.push(`<li>${renderInline(orderedMatch[1])}</li>`);
      continue;
    }

    if (!line) {
      closeList();
      continue;
    }

    closeList();

    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      blocks.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
      continue;
    }

    if (/^---+$/.test(line)) {
      blocks.push("<hr>");
      continue;
    }

    if (line.startsWith(">")) {
      blocks.push(`<blockquote>${renderInline(line.replace(/^>\s?/, ""))}</blockquote>`);
      continue;
    }

    blocks.push(`<p>${renderInline(line)}</p>`);
  }

  closeList();

  return blocks.join("\n");
}

function renderInline(text) {
  let escaped = escapeHtml(text);
  escaped = escaped.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">');
  escaped = escaped.replace(/`([^`]+)`/g, "<code>$1</code>");
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  escaped = escaped.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  escaped = escaped.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  return escaped;
}

function excerptFromMarkdown(md, length = 160) {
  const text = md
    .replace(/`{3}[\s\S]*?`{3}/g, "")
    .replace(/[#>*_\-\[\]()`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > length ? `${text.slice(0, length - 3)}...` : text;
}

function normalizeTags(tags) {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map(String).filter(Boolean);
  if (typeof tags === "string") return tags.split(",").map((tag) => tag.trim()).filter(Boolean);
  return [];
}

function renderTagList(tags) {
  if (!tags.length) return "";
  return `
    <div class="tag-list">
      ${tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}
    </div>
  `;
}

function collectTags(posts, language) {
  return Array.from(new Set(posts.flatMap((post) => post.tags)))
    .sort((a, b) => a.localeCompare(b, language));
}

function buildUrl(base, pathname) {
  if (!base) return pathname;
  const trimmed = base.replace(/\/+$/, "");
  const pathValue = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${trimmed}${pathValue}`;
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function copyDir(source, target) {
  const entries = await fs.readdir(source, { withFileTypes: true }).catch(() => []);
  if (!entries.length) return;
  await ensureDir(target);

  for (const entry of entries) {
    const srcPath = path.join(source, entry.name);
    const destPath = path.join(target, entry.name);
    if (entry.isDirectory()) {
      await copyDir(srcPath, destPath);
    } else if (entry.isFile()) {
      await fs.copyFile(srcPath, destPath);
    }
  }
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] === currentFile) {
  build().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
