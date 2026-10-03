import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client.ts";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("Set TEST_DATABASE_URL to an isolated local portfolio_audit_test database");
const url = new URL(databaseUrl);
if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/portfolio_audit_test") {
  throw new Error("Integration tests only write to the isolated local portfolio_audit_test database");
}
process.env.DATABASE_URL = databaseUrl;
const pool = new pg.Pool({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

test("migrated schema supports publication, content, tag replacement and task cascade", async () => {
  const rollback = new Error("rollback integration fixtures");
  try {
    await prisma.$transaction(async tx => {
      const project = await tx.project.create({ data: {
        name: "Integration project", slug: "integration-project", year: 2026, stack: [],
        content: { type: "doc", content: [{ type: "paragraph" }] },
        tasks: { create: { title: "Cascade task" } },
      }, include: { tasks: true } });
      assert.equal(project.content.type, "doc");
      await tx.project.delete({ where: { id: project.id } });
      assert.equal(await tx.task.count({ where: { projectId: project.id } }), 0);

      const tags = await Promise.all(["first", "second"].map(name => tx.tag.create({
        data: { name: `integration-${name}`, slug: `integration-${name}` },
      })));
      const post = await tx.post.create({ data: {
        title: "Integration article", slug: "integration-article", status: "draft",
        tags: { create: { tagId: tags[0].id } },
      } });
      assert.equal(await tx.post.count({ where: { id: post.id, status: "published" } }), 0);
      await tx.post.update({ where: { id: post.id }, data: {
        status: "published", publishedAt: new Date(), readingTime: 1,
        tags: { deleteMany: {}, create: { tagId: tags[1].id } },
      } });
      assert.equal(await tx.post.count({ where: { id: post.id, status: "published" } }), 1);
      const links = await tx.postTag.findMany({ where: { postId: post.id } });
      assert.deepEqual(links.map(link => link.tagId), [tags[1].id]);
      await tx.post.delete({ where: { id: post.id } });
      assert.equal(await tx.postTag.count({ where: { postId: post.id } }), 0);
      throw rollback;
    });
  } catch (error) {
    if (error !== rollback) throw error;
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
});

test("shared login counters enforce concurrent limits and reset expired windows", async () => {
  const { checkLoginRateLimit } = await import("../../src/lib/login-rate-limit-store.ts");
  const { prisma: limiterPrisma } = await import("../../src/lib/db.ts");
  try {
    await limiterPrisma.loginRateLimit.deleteMany();
    const attempts = await Promise.all(Array.from({ length: 12 }, () => checkLoginRateLimit("127.0.0.1", "admin@example.test")));
    assert.equal(attempts.filter(Boolean).length, 5);
    await limiterPrisma.loginRateLimit.updateMany({ data: { expiresAt: new Date(0) } });
    assert.equal(await checkLoginRateLimit("127.0.0.1", "admin@example.test"), true);
  } finally {
    await limiterPrisma.loginRateLimit.deleteMany();
    await limiterPrisma.$disconnect();
  }
});
