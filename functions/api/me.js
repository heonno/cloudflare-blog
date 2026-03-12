import { parseCookies, verifySession } from "../_utils/auth.js";
import { json } from "../_utils/page.js";

export async function onRequest(context) {
  const { request, env } = context;
  const cookies = parseCookies(request);
  const secret = env.ADMIN_SECRET || env.ADMIN_PASSWORD || "";
  const session = await verifySession(cookies.session, secret);

  if (!session) {
    return json({ ok: false }, { status: 401 });
  }

  return json({ ok: true, user: session.sub });
}
