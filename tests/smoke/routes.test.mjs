import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("Set TEST_DATABASE_URL to an isolated local portfolio_audit_test database");
const url = new URL(databaseUrl);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.pathname !== "/portfolio_audit_test") {
  throw new Error("Smoke tests only write to the isolated local portfolio_audit_test database");
}
process.env.DATABASE_URL = databaseUrl;
const pool = new pg.Pool({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

test("production routes render content, metadata, pagination and protect admin/drafts", { timeout: 60000 }, async () => {
  const fixture = `smoke-${Date.now()}`;
  const base = "http://127.0.0.1:3100";
  let server;
  let serverOutput = "";
  const article = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Verified server-rendered article body" }] }] };
  try {
    await prisma.post.createMany({ data: Array.from({ length: 21 }, (_, index) => ({
      slug: `${fixture}-post-${index}`, title: `${fixture} Article ${index}`,
      status: "published", publishedAt: new Date(), content: article, readingTime: 1,
    })) });
    await prisma.post.create({ data: { slug: `${fixture}-draft`, title: "Private draft", status: "draft", content: article } });
    await prisma.project.create({ data: {
      name: `${fixture} Case study`, slug: `${fixture}-project`, year: 2026, stack: [],
      visibility: "published", content: article, privateNotes: "CONFIDENTIAL_SMOKE_NOTE",
    } });
    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3100"], {
      env: { ...process.env, DATABASE_URL: databaseUrl }, stdio: ["ignore", "pipe", "pipe"],
    });
    server.stdout.on("data", chunk => { serverOutput += chunk; });
    server.stderr.on("data", chunk => { serverOutput += chunk; });
    server.on("error", error => { serverOutput += error.message; });
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      if (server.exitCode !== null) throw new Error(`Server exited: ${serverOutput}`);
      try {
        const response = await fetch(`${base}/robots.txt`, { signal: AbortSignal.timeout(1000) });
        if (response.ok) { ready = true; break; }
      } catch { /* Wait for the local server to bind. */ }
      await delay(200);
    }
    assert.ok(ready, serverOutput);
    const response = await fetch(`${base}/blog/${fixture}-post-0`);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<p>Verified server-rendered article body<\/p>/);
    assert.match(html, /rel="canonical"/);
    assert.ok(html.includes(`https://ajazizi.dev/blog/${fixture}-post-0`));
    // Streamed Next responses may retain 200 while emitting not-found/noindex.
    const draftHtml = await fetch(`${base}/blog/${fixture}-draft`).then(r => r.text());
    assert.ok(!draftHtml.includes("Verified server-rendered article body"));
    assert.match(draftHtml, /noindex/);

    const projectHtml = await fetch(`${base}/work/${fixture}-project`).then(r => r.text());
    assert.match(projectHtml, /<p>Verified server-rendered article body<\/p>/);
    assert.ok(!projectHtml.includes("CONFIDENTIAL_SMOKE_NOTE"));
    for (const path of [`/blog/${fixture}-post-0/opengraph-image`, `/work/${fixture}-project/opengraph-image`]) {
      const image = await fetch(`${base}${path}`);
      assert.equal(image.status, 200, `Social image renders at ${path}`);
      assert.match(image.headers.get("content-type"), /image\/png/);
      assert.ok((await image.arrayBuffer()).byteLength > 100);
    }
    const pageTwo = await fetch(`${base}/blog?page=2`).then(r => r.text());
    assert.ok(pageTwo.replace(/<!--[\s\S]*?-->/g, "").includes("Page 2 of 2"), "Second page shows the bounded page count");
    assert.ok(pageTwo.includes('href="https://ajazizi.dev/blog?page=2"'));
    const invalidPage = await fetch(`${base}/blog?page=999999`).then(r => r.text());
    assert.ok(invalidPage.replace(/<!--[\s\S]*?-->/g, "").includes("Page 2 of 2"), "Out-of-range page is clamped to the last page");
    assert.ok(invalidPage.includes('href="https://ajazizi.dev/blog?page=2"'));

    const admin = await fetch(`${base}/admin/projects`, { redirect: "manual" });
    assert.equal(admin.status, 307);
    assert.ok(admin.headers.get("location").endsWith("/admin/login"));
    const { signSessionToken } = await import("../../src/lib/session.ts");
    const cookie = `admin_session=${await signSessionToken()}`;
    const adminForm = await fetch(`${base}/admin/projects/new`, { headers: { cookie } });
    assert.equal(adminForm.status, 200);
    const formHtml = await adminForm.text();
    assert.match(formHtml, /for="name"/);
    assert.match(formHtml, /id="name"/);
  } finally {
    if (server && server.exitCode === null) {
      const exited = new Promise(resolve => server.once("exit", resolve));
      server.kill("SIGTERM");
      await exited;
    }
    await prisma.post.deleteMany({ where: { slug: { startsWith: fixture } } });
    await prisma.project.deleteMany({ where: { slug: { startsWith: fixture } } });
    await prisma.$disconnect();
    await pool.end();
  }
});
