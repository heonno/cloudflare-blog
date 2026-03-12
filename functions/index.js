import { resolveSite } from "./_utils/site.js";
import { buildUrl, formatDate, json, renderLayout } from "./_utils/page.js";
import { escapeHtml } from "./_utils/markdown.js";

export async function onRequest(context) {
  const { request, env } = context;
  const site = resolveSite(env);
  const url = new URL(request.url);
  const query = url.searchParams.get("q")?.trim() || "";
  const limit = Number(url.searchParams.get("limit") || 30);

  const like = `%${query}%`;
  const stmt = env.DB.prepare(
    `SELECT id, slug, title, summary, tags, published_at
     FROM posts
     WHERE status = 'published'
     ${query ? "AND (title LIKE ? OR summary LIKE ? OR content_md LIKE ?)" : ""}
     ORDER BY published_at DESC
     LIMIT ?`
  );

  const bindings = query ? [like, like, like, limit] : [limit];
  const { results } = await stmt.bind(...bindings).all();

  const cards = results.map((post) => {
    const dateLabel = formatDate(post.published_at);
    const tags = post.tags ? ` · ${escapeHtml(post.tags)}` : "";
    return `
      <article class="card">
        <h2><a href="/posts/${post.slug}/">${escapeHtml(post.title)}</a></h2>
        <div class="meta">${dateLabel}${tags}</div>
        <p>${escapeHtml(post.summary || "")}</p>
      </article>
    `;
  }).join("");

  const content = `
    <div class="search">
      <form method="get" action="/">
        <input type="search" name="q" placeholder="搜索文章..." value="${escapeHtml(query)}">
        <button type="submit">搜索</button>
      </form>
      <a class="admin-link" href="/admin/">写文章</a>
    </div>
    <section class="grid">
      ${cards || `<div class="empty">暂无发布文章。</div>`}
    </section>
  `;

  const html = renderLayout({
    site,
    title: site.title,
    description: site.description,
    canonical: buildUrl(site.url, url.pathname),
    content,
  });

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}
