import { buildSessionCookie, signSession } from "../_utils/auth.js";
import { json } from "../_utils/page.js";

export async function onRequestPost(context) {
  const { request, env } = context;
  const body = await request.json().catch(() => ({}));
  const password = String(body.password || "");
  const adminPassword = env.ADMIN_PASSWORD || "";

  if (!adminPassword || password !== adminPassword) {
    return json({ ok: false, message: "密码错误。" }, { status: 401 });
  }

  const secret = env.ADMIN_SECRET || adminPassword;
  const payload = {
    sub: "admin",
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const token = await signSession(payload, secret);
  const cookie = buildSessionCookie(token, request);

  return json(
    { ok: true },
    {
      headers: {
        "Set-Cookie": cookie,
      },
    }
  );
}
