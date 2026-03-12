const encoder = new TextEncoder();

export async function signSession(payload, secret) {
  const data = JSON.stringify(payload);
  const signature = await hmacSha256(data, secret);
  return `${base64UrlEncode(data)}.${base64UrlEncode(signature)}`;
}

export async function verifySession(token, secret) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [dataB64, sigB64] = parts;
  const data = base64UrlDecode(dataB64);
  if (!data) return null;
  const expectedSig = await hmacSha256(data, secret);
  const actualSig = base64UrlDecode(sigB64);
  if (!actualSig || expectedSig.length !== actualSig.length) return null;
  if (!timingSafeEqual(expectedSig, actualSig)) return null;
  const payload = JSON.parse(data);
  if (!payload || !payload.exp || Date.now() > payload.exp) return null;
  return payload;
}

export function parseCookies(request) {
  const header = request.headers.get("Cookie") || "";
  const result = {};
  header.split(";").forEach((part) => {
    const [key, ...rest] = part.trim().split("=");
    if (!key) return;
    result[key] = decodeURIComponent(rest.join("="));
  });
  return result;
}

export function buildSessionCookie(value, request) {
  const secure = request.url.startsWith("https://");
  const parts = [
    `session=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=604800",
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

export function clearSessionCookie(request) {
  const secure = request.url.startsWith("https://");
  const parts = [
    "session=",
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

async function hmacSha256(data, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return new Uint8Array(signature);
}

function base64UrlEncode(input) {
  const bytes = typeof input === "string" ? encoder.encode(input) : input;
  let base64 = btoa(String.fromCharCode(...bytes));
  base64 = base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return base64;
}

function base64UrlDecode(input) {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(input.length + (4 - (input.length % 4)) % 4, "=");
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function timingSafeEqual(a, b) {
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}
