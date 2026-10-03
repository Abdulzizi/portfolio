import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLoginInput, trustedLoginIp, loginBuckets, consumeLoginLimits } from "./login-rate-limit.js";

test("login input rejects files, missing fields, and bcrypt-truncated passwords", () => {
  const form = new FormData();
  assert.equal(parseLoginInput(form), null);
  form.set("email", " ADMIN@example.com ");
  form.set("password", "valid");
  assert.deepEqual(parseLoginInput(form), { email: "admin@example.com", password: "valid" });
  form.set("password", "é".repeat(37));
  assert.equal(parseLoginInput(form), null);
  form.set("password", new Blob(["abc"]));
  assert.equal(parseLoginInput(form), null);
});

test("only Vercel's single valid IP header is trusted", () => {
  const headers = new Headers({ "x-forwarded-for": "192.0.2.1" });
  assert.equal(trustedLoginIp(headers, false), "unknown");
  assert.equal(trustedLoginIp(headers, true), "192.0.2.1");
  headers.set("x-forwarded-for", "192.0.2.1, 127.0.0.1");
  assert.equal(trustedLoginIp(headers, true), "unknown");
});

test("rotating IPs cannot bypass the shared account limit", async () => {
  const counts = new Map();
  const consume = async (key, limit) => {
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts.get(key) <= limit;
  };
  for (let i = 0; i < 10; i++) assert.equal(await consumeLoginLimits(`192.0.2.${i}`, consume, true), true);
  assert.equal(await consumeLoginLimits("192.0.2.99", consume, true), false);
});

test("per-IP attempts stop before account work, and IP keys contain no raw IP", async () => {
  const counts = new Map();
  const consume = async (key, limit) => {
    counts.set(key, (counts.get(key) || 0) + 1);
    return counts.get(key) <= limit;
  };
  for (let i = 0; i < 5; i++) assert.equal(await consumeLoginLimits("192.0.2.1", consume, true), true);
  assert.equal(await consumeLoginLimits("192.0.2.1", consume, true), false);
  assert.equal(counts.get("login:admin"), 5);
  assert.equal(loginBuckets("192.0.2.1")[1].key.includes("192.0.2.1"), false);
});

test("store outages propagate for the action to fail closed", async () => {
  await assert.rejects(consumeLoginLimits("unknown", async () => { throw new Error("DB down"); }), /DB down/);
});

test("arbitrary emails never consume or create account buckets", () => {
  assert.equal(loginBuckets("192.0.2.1", false).some(({ key }) => key === "login:admin"), false);
  assert.equal(loginBuckets("192.0.2.1", true).some(({ key }) => key === "login:admin"), true);
});
