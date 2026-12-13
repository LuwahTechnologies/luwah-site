import "server-only";
import crypto from "crypto";

/**
 * Gate for the internal invoice builder. Three env vars, all or none:
 * INVOICE_PATH_TOKEN (URL segment), INVOICE_ADMIN_SECRET (login), and
 * INVOICE_SESSION_SECRET (HMAC key for the cookie). Each must be 32+ chars.
 * Every function fails closed when the module is not configured.
 */
export const SESSION_COOKIE = "ib_session";
const SESSION_SECONDS = 28800;
const MIN_LEN = 32;

function env() {
  return {
    path: process.env.INVOICE_PATH_TOKEN ?? "",
    admin: process.env.INVOICE_ADMIN_SECRET ?? "",
    session: process.env.INVOICE_SESSION_SECRET ?? "",
  };
}

export function invoiceConfigured(): boolean {
  const e = env();
  // The path token must be URL safe. Hex only, so a stray "/" or "+" from a
  // base64 generator cannot make the route 404 with no hint why.
  if (!/^[A-Za-z0-9_-]+$/.test(e.path)) return false;
  return [e.path, e.admin, e.session].every((v) => v.length >= MIN_LEN);
}

// Hash both sides first so timingSafeEqual sees equal lengths and the length
// of the secret does not leak through timing.
function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function pathKeyMatches(key: string): boolean {
  if (!invoiceConfigured() || typeof key !== "string") return false;
  return safeEqual(key, env().path);
}

export function adminSecretMatches(s: string): boolean {
  if (!invoiceConfigured() || typeof s !== "string") return false;
  return safeEqual(s, env().admin);
}

function sign(exp: number): string {
  return crypto
    .createHmac("sha256", env().session)
    .update(`ib:${exp}`)
    .digest("base64url");
}

export function makeSessionCookie(now: number = Math.floor(Date.now() / 1000)): {
  value: string;
  maxAge: number;
} {
  if (!invoiceConfigured()) return { value: "", maxAge: 0 };
  const exp = now + SESSION_SECONDS;
  return { value: `${exp}.${sign(exp)}`, maxAge: SESSION_SECONDS };
}

export function sessionValid(
  value: string | undefined,
  now: number = Math.floor(Date.now() / 1000)
): boolean {
  try {
    if (!invoiceConfigured() || !value) return false;
    const i = value.lastIndexOf(".");
    if (i < 1) return false;
    const expStr = value.slice(0, i);
    const sig = value.slice(i + 1);
    if (!/^\d{1,12}$/.test(expStr)) return false;
    const exp = Number(expStr);
    if (!Number.isInteger(exp)) return false;
    if (!(now < exp && exp <= now + SESSION_SECONDS)) return false;
    return safeEqual(sig, sign(exp));
  } catch {
    return false;
  }
}
