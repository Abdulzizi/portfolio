import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

function createPrismaClient() {
  const isLocalDev = process.env.DATABASE_URL?.startsWith("prisma+postgres");
  const connectionString = isLocalDev
    ? "postgres://postgres:postgres@localhost:51214/template1?sslmode=disable"
    : process.env.DATABASE_URL;
  let isLocal = Boolean(isLocalDev);
  try {
    const host = new URL(connectionString ?? "").hostname;
    isLocal ||= ["localhost", "127.0.0.1", "[::1]", "::1"].includes(host);
  } catch { /* Prisma reports a missing or invalid connection URL. */ }
  const pool = new pg.Pool({
    connectionString,
    // node-postgres validates the TLS cert chain strictly and Supabase's
    // pooler cert doesn't chain to a root Node trusts by default (unlike
    // the Prisma CLI's own engine, which is more lenient) — the connection
    // is still encrypted, just not certificate-validated. Only needed for
    // real (non-local-dev) connections.
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    // Serverless: many function instances each open their own pool, so keep
    // this small — the external pooler (Supabase's transaction-mode pooler
    // in prod) does the real connection multiplexing, not this pool.
    max: isLocal ? 10 : 3,
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const adapter = new PrismaPg(pool as any);
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
