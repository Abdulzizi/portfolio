import { prisma } from "./db";
import { consumeLoginLimits } from "./login-rate-limit";

export async function checkLoginRateLimit(ip: string, email: string) {
  // Opportunistic bounded cleanup prevents expired IP buckets accumulating.
  if (Math.random() < 0.01) {
    await prisma.$executeRaw`
      DELETE FROM login_rate_limits WHERE expires_at <= CURRENT_TIMESTAMP AND key IN (
        SELECT key FROM login_rate_limits WHERE expires_at <= CURRENT_TIMESTAMP
        ORDER BY expires_at LIMIT 100
      )
    `;
  }
  return consumeLoginLimits(ip, async (key: string, limit: number, seconds: number) => {
    const rows = await prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO login_rate_limits (key, count, expires_at)
      VALUES (${key}, 1, CURRENT_TIMESTAMP + ${seconds} * INTERVAL '1 second')
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN login_rate_limits.expires_at <= CURRENT_TIMESTAMP
          THEN 1 ELSE LEAST(login_rate_limits.count + 1, ${limit + 1}) END,
        expires_at = CASE WHEN login_rate_limits.expires_at <= CURRENT_TIMESTAMP
          THEN CURRENT_TIMESTAMP + ${seconds} * INTERVAL '1 second'
          ELSE login_rate_limits.expires_at END
      RETURNING count
    `;
    return rows[0].count <= limit;
  }, email === process.env.ADMIN_EMAIL?.trim().toLowerCase());
}
