import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "rt_session";

function sign(value: string) {
  const secret = process.env.APP_PASSWORD || "dev";
  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}

export function sessionToken() {
  return sign("resume-tailor-session");
}

export async function isLoggedIn() {
  if (!process.env.APP_PASSWORD) return true; // local dev
  const c = (await cookies()).get(COOKIE)?.value;
  if (!c) return false;
  const a = crypto.createHash("sha256").update(c).digest();
  const b = crypto.createHash("sha256").update(sessionToken()).digest();
  return crypto.timingSafeEqual(a, b);
}

export function checkPassword(pw: string) {
  const expected = process.env.APP_PASSWORD || "";
  const a = crypto.createHash("sha256").update(pw).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return expected.length > 0 && crypto.timingSafeEqual(a, b);
}

export function checkWebhookToken(token: string | null) {
  const expected = process.env.WEBHOOK_SECRET;
  if (!expected || !token) return false;
  const a = crypto.createHash("sha256").update(token).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export const SESSION_COOKIE = COOKIE;
