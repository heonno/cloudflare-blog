import { parseCookies, verifySession } from "../../_utils/auth.js";
import { json } from "../../_utils/page.js";
import { buildPostPayload, normalizeTags, slugify } from "../../_utils/posts.js";

export async function onRequestGet(context) {
  const { request, env, params } = context;
  const session = await requireAuth(request, env);
  if (!session) return json({ ok: false }, { status: 401 });

  const post = await env.DB.prepare(
    `SELECT id, slug, title, summary, content_md, tags, status, created_at, updated_at, published_at
     FROM posts WHERE id = ?`
  ).bind(params.id).first();

  if (!post) return json({ ok: false, message: "未找到文章。" }, { status: 404 });
  return json({ ok: true, post });
}

export async function onRequestPut(context) {
  const { request, env, params } = context;
  const session = await requireAuth(request, env);
  if (!session) return json({ ok: false }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const payload = buildPostPayload(body);
  if (payload.error) return json({ ok: false, message: payload.error }, { status: 400 });

  const now = new Date().toISOString();
  const baseSlug = body.slug ? slugify(body.slug) : slugify(payload.title);
  const slug = await ensureUniqueSlug(env, baseSlug, params.id);
  const tags = normalizeTags(payload.tags).join(",");

  const existing = await env.DB.prepare("SELECT published_at FROM posts WHERE id = ?").bind(params.id).first();
  if (!existing) return json({ ok: false, message: "未找到文章。" }, { status: 404 });

  const publishedAt = payload.status === "published" ? (existing.published_at || now) : null;

  await env.DB.prepare(
    `UPDATE posts
     SET slug = ?, title = ?, summary = ?, content_md = ?, content_html = ?, tags = ?, status = ?, updated_at = ?, published_at = ?
     WHERE id = ?`
  ).bind(
    slug,
    payload.title,
    payload.summary,
    payload.content_md,
    payload.content_html,
    tags,
    payload.status,
    now,
    publishedAt,
    params.id
  ).run();

  return json({ ok: true, id: params.id, slug });
}

export async function onRequestDelete(context) {
  const { request, env, params } = context;
  const session = await requireAuth(request, env);
  if (!session) return json({ ok: false }, { status: 401 });

  await env.DB.prepare("DELETE FROM posts WHERE id = ?").bind(params.id).run();
  return json({ ok: true });
}

async function requireAuth(request, env) {
  const cookies = parseCookies(request);
  const secret = env.ADMIN_SECRET || env.ADMIN_PASSWORD || "";
  return verifySession(cookies.session, secret);
}

async function ensureUniqueSlug(env, baseSlug, currentId) {
  let slug = baseSlug;
  let counter = 1;
  while (true) {
    const existing = await env.DB.prepare("SELECT id FROM posts WHERE slug = ?").bind(slug).first();
    if (!existing || existing.id === currentId) return slug;
    counter += 1;
    slug = `${baseSlug}-${counter}`;
  }
}
