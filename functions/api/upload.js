import { parseCookies, verifySession } from "../_utils/auth.js";
import { json } from "../_utils/page.js";

export async function onRequestPost(context) {
  const { request, env } = context;
  const session = await requireAuth(request, env);
  if (!session) return json({ ok: false }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const filename = sanitizeFilename(body.filename || "upload.bin");
  const contentType = String(body.contentType || "application/octet-stream");
  const data = String(body.data || "");
  if (!data) return json({ ok: false, message: "文件内容为空。" }, { status: 400 });

  const buffer = base64ToArrayBuffer(data);
  if (!buffer) return json({ ok: false, message: "无法解析文件内容。" }, { status: 400 });

  const now = new Date();
  const key = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}-${filename}`;

  await env.BLOG_MEDIA.put(key, buffer, {
    httpMetadata: { contentType },
  });

  const publicUrl = env.R2_PUBLIC_URL
    ? `${env.R2_PUBLIC_URL.replace(/\/+$/, "")}/${key}`
    : `/media/${key}`;

  return json({ ok: true, key, url: publicUrl });
}

async function requireAuth(request, env) {
  const cookies = parseCookies(request);
  const secret = env.ADMIN_SECRET || env.ADMIN_PASSWORD || "";
  return verifySession(cookies.session, secret);
}

function sanitizeFilename(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "") || "upload.bin";
}

function base64ToArrayBuffer(base64) {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}
