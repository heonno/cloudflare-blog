import { clearSessionCookie } from "../_utils/auth.js";
import { json } from "../_utils/page.js";

export async function onRequestPost(context) {
  const { request } = context;
  const cookie = clearSessionCookie(request);
  return json(
    { ok: true },
    {
      headers: {
        "Set-Cookie": cookie,
      },
    }
  );
}
