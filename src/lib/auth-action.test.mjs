import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { loadActionModule } from "./action-test-loader.mjs";
import { parseLoginInput, trustedLoginIp, consumeLoginLimits } from "./login-rate-limit.js";

function authFixture({ allowed = true, valid = true, outage = false } = {}) {
  const verifyCredentials = mock.fn(async () => valid);
  const createSession = mock.fn(async () => {});
  const redirect = mock.fn((path) => { throw new Error(`redirect:${path}`); });
  const checkLoginRateLimit = mock.fn(async () => {
    if (outage) throw new Error("DB unavailable");
    return allowed;
  });
  const action = loadActionModule("../app/actions/auth.ts", {
    "next/navigation": { redirect },
    "next/headers": { headers: async () => new Headers() },
    "@/lib/auth": { verifyCredentials, createSession, deleteSession: async () => {} },
    "@/lib/login-rate-limit": { parseLoginInput, trustedLoginIp },
    "@/lib/login-rate-limit-store": { checkLoginRateLimit },
  });
  const form = new FormData();
  form.set("email", " ADMIN@example.com ");
  form.set("password", "valid-password");
  return { ...action, form, verifyCredentials, createSession, redirect, checkLoginRateLimit };
}

test("actual login action fails closed on a database outage", async () => {
  const f = authFixture({ outage: true });
  const log = mock.method(console, "error", () => {});
  try {
    assert.match((await f.login(undefined, f.form)).error, /temporarily unavailable/);
    assert.equal(f.verifyCredentials.mock.callCount(), 0);
    assert.equal(f.createSession.mock.callCount(), 0);
  } finally { log.mock.restore(); }
});

test("actual login action never runs bcrypt after rate denial", async () => {
  const f = authFixture({ allowed: false });
  assert.match((await f.login(undefined, f.form)).error, /Too many attempts/);
  assert.equal(f.verifyCredentials.mock.callCount(), 0);
  assert.equal(f.createSession.mock.callCount(), 0);
});

test("actual login action creates a session and redirects on valid credentials", async () => {
  const f = authFixture();
  await assert.rejects(f.login(undefined, f.form), /redirect:\/admin/);
  assert.deepEqual(f.verifyCredentials.mock.calls[0].arguments, ["admin@example.com", "valid-password"]);
  assert.equal(f.createSession.mock.callCount(), 1);
});

test("actual login action rejects malformed input before database or bcrypt", async () => {
  const f = authFixture();
  f.form.set("password", new Blob(["abc"]));
  assert.equal((await f.login(undefined, f.form)).error, "Invalid credentials");
  assert.equal(f.checkLoginRateLimit.mock.callCount(), 0);
});

test("actual store applies atomic database results and stops on denial", async () => {
  const query = mock.fn(async () => [{ count: 31 }]);
  const store = loadActionModule("./login-rate-limit-store.ts", {
    "./db": { prisma: { $queryRaw: query, $executeRaw: async () => {} } },
    "./login-rate-limit": { consumeLoginLimits },
  });
  assert.equal(await store.checkLoginRateLimit("192.0.2.1", "admin@example.com"), false);
  assert.equal(query.mock.callCount(), 1);
  const [parts, ...parameters] = query.mock.calls[0].arguments;
  assert.match(parts.join("?"), /ON CONFLICT \(key\) DO UPDATE/);
  assert.match(parts.join("?"), /CURRENT_TIMESTAMP/);
  assert.equal(parameters[0], "login:global");
});

test("actual store propagates database outages", async () => {
  const store = loadActionModule("./login-rate-limit-store.ts", {
    "./db": { prisma: { $queryRaw: async () => { throw new Error("DB down"); }, $executeRaw: async () => {} } },
    "./login-rate-limit": { consumeLoginLimits },
  });
  await assert.rejects(store.checkLoginRateLimit("unknown", "other@example.com"), /DB down/);
});
