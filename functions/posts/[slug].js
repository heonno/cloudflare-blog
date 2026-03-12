import { resolveSite } from "../_utils/site.js";
import { buildUrl, formatDate, renderLayout } from "../_utils/page.js";
import { escapeHtml } from "../_utils/markdown.js";

export async function onRequest(context) {
  const { params, env, request } = context;
  const site = resolveSite(env);
  const slug = params.slug;
  const stmt = env.DB.prepare(
    `SELECT title, summary, content_html, tags, published_at
     FROM posts
     WHERE status = 'published' AND slug = ?`
  );
  const post = await stmt.bind(slug).first();

  if (!post) {
    return new Response("Not Found", { status: 404 });
  }

  const dateLabel = formatDate(post.published_at);
  const tags = post.tags ? ` · ${escapeHtml(post.tags)}` : "";
  const content = `
    <article class="post">
      <h1>${escapeHtml(post.title)}</h1>
      <div class="meta">${dateLabel}${tags}</div>
      ${post.content_html}
    </article>
  `;

  const html = renderLayout({
    site,
    title: `${post.title} | ${site.title}`,
    description: post.summary,
    canonical: buildUrl(site.url, new URL(request.url).pathname),
    content,
  });

  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
