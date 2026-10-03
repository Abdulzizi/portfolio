import { createHash } from "node:crypto";
import { isIP } from "node:net";

export const LOGIN_WINDOW_SECONDS = 15 * 60;

export function parseLoginInput(formData) {
  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof email !== "string" || typeof password !== "string") return null;
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || normalizedEmail.length > 254 || !password ||
      Buffer.byteLength(password, "utf8") > 72) return null;
  return { email: normalizedEmail, password };
}

export function trustedLoginIp(headers, isVercel = process.env.VERCEL === "1") {
  // Vercel overwrites this header at its edge. Outside Vercel, do not trust
  // caller-supplied forwarding headers; use a shared conservative bucket.
  if (!isVercel) return "unknown";
  const value = headers.get("x-forwarded-for")?.trim();
  return value && isIP(value) ? value : "unknown";
}

export function loginBuckets(ip, isAdminEmail = false) {
  return [
    { key: "login:global", limit: 30 },
    { key: `login:ip:${createHash("sha256").update(ip).digest("hex")}`, limit: 5 },
    // Never create buckets from submitted emails. Only the configured admin
    // address consumes the account bucket; random emails cannot exhaust it.
    ...(isAdminEmail ? [{ key: "login:admin", limit: 10 }] : []),
  ];
}

export async function consumeLoginLimits(ip, consume, isAdminEmail = false) {
  for (const bucket of loginBuckets(ip, isAdminEmail)) {
    if (!(await consume(bucket.key, bucket.limit, LOGIN_WINDOW_SECONDS))) return false;
  }
  return true;
}
