import { parseCookies, verifySession } from "../../_utils/auth.js";
import { json } from "../../_utils/page.js";
import { buildPostPayload, normalizeTags, slugify } from "../../_utils/posts.js";

export async function onRequestGet(context) {
  const { request, env } = context;
  const session = await requireAuth(request, env);
  if (!session) return json({ ok: false }, { status: 401 });

  const url = new URL(request.url);
  const status = url.searchParams.get("status") || "all";
  const query = url.searchParams.get("q")?.trim() || "";
  const limit = Number(url.searchParams.get("limit") || 50);

  const where = [];
  const bindings = [];
  if (status !== "all") {
    where.push("status = ?");
    bindings.push(status);
  }
  if (query) {
    const like = `%${query}%`;
    where.push("(title LIKE ? OR summary LIKE ? OR content_md LIKE ?)");
    bindings.push(like, like, like);
  }

  const sql = `SELECT id, slug, title, summary, tags, status, created_at, updated_at, published_at
               FROM posts
               ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
               ORDER BY created_at DESC
               LIMIT ?`;
  bindings.push(limit);

  const { results } = await env.DB.prepare(sql).bind(...bindings).all();
  return json({ ok: true, posts: results });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const session = await requireAuth(request, env);
  if (!session) return json({ ok: false }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const payload = buildPostPayload(body);
  if (payload.error) {
    return json({ ok: false, message: payload.error }, { status: 400 });
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const baseSlug = body.slug ? slugify(body.slug) : slugify(payload.title);
  const slug = await ensureUniqueSlug(env, baseSlug);
  const tags = normalizeTags(payload.tags).join(",");
  const publishedAt = payload.status === "published" ? now : null;

  await env.DB.prepare(
    `INSERT INTO posts (id, slug, title, summary, content_md, content_html, tags, status, created_at, updated_at, published_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id,
    slug,
    payload.title,
    payload.summary,
    payload.content_md,
    payload.content_html,
    tags,
    payload.status,
    now,
    now,
    publishedAt
  ).run();

  return json({ ok: true, id, slug });
}

async function requireAuth(request, env) {
  const cookies = parseCookies(request);
  const secret = env.ADMIN_SECRET || env.ADMIN_PASSWORD || "";
  return verifySession(cookies.session, secret);
}

async function ensureUniqueSlug(env, baseSlug) {
  let slug = baseSlug;
  let counter = 1;
  while (true) {
    const existing = await env.DB.prepare("SELECT id FROM posts WHERE slug = ?").bind(slug).first();
    if (!existing) return slug;
    counter += 1;
    slug = `${baseSlug}-${counter}`;
  }
}
