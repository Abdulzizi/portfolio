import test from "node:test";
import assert from "node:assert/strict";
import { loadActionModule } from "./action-test-loader.mjs";
import { parseContent } from "./content-metrics.js";
import { hasImageWithoutAlt } from "./content-validation.js";
import * as artwork from "./project-art-variant.js";
import * as helpers from "./action-helpers.js";
import * as validation from "./format-validation.js";
import { slugify } from "./slug.js";

function actions(project, requireAuth = async () => {}) {
  const paths = [];
  const api = loadActionModule("../app/actions/projects.ts", {
    "@/lib/db": { prisma: { project } },
    "next/cache": { revalidatePath: path => paths.push(path) },
    "next/navigation": { redirect: path => { throw { digest: "NEXT_REDIRECT;", path }; } },
    "@/lib/auth": { requireAuth },
    "@/lib/content-validation": { hasImageWithoutAlt },
    "@/lib/content-metrics": { parseContent },
    "@/lib/project-art-variant": artwork,
    "@/lib/slug": { slugify },
    "@/lib/action-helpers": helpers,
    "@/lib/format-validation": validation,
  });
  return { ...api, paths };
}
const content = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Public case study" }] }] };
function form() {
  const data = new FormData();
  for (const [key, value] of Object.entries({ name: "Renamed project", year: "2026", status: "done", visibility: "published", tint: "#ff5938", stack: "React, Next.js", privateNotes: "Secret internal notes", content: JSON.stringify(content) })) data.set(key, value);
  return data;
}
test("project rename preserves public URL and keeps private notes separate from case study", async () => {
  let saved;
  const api = actions({ findUnique: async () => ({ slug: "original-project" }), update: async ({ data }) => { saved = data; } });
  assert.equal(await api.updateProject("p", form()), undefined);
  assert.equal(saved.slug, "original-project");
  assert.deepEqual(saved.content, content);
  assert.equal(saved.privateNotes, "Secret internal notes");
  assert.ok(!JSON.stringify(saved.content).includes(saved.privateNotes));
  assert.ok(api.paths.includes("/work/original-project"));
  assert.ok(api.paths.includes("/sitemap.xml"));
});
test("project creation saves case-study content and propagates redirect after invalidation", async () => {
  let saved;
  const api = actions({ findUnique: async () => null, create: async ({ data }) => { saved = data; return { id: "p", slug: data.slug }; } });
  await assert.rejects(api.createProject(form()), error => error.path === "/admin/projects/p");
  assert.equal(saved.slug, "renamed-project");
  assert.deepEqual(saved.content, content);
  assert.equal(saved.visibility, "published");
  assert.ok(api.paths.includes("/work/renamed-project"));
});
test("missing content never copies private notes into public case study", async () => {
  let saved;
  const api = actions({ findUnique: async () => ({ slug: "original" }), update: async ({ data }) => { saved = data; } });
  const data = form(); data.delete("content");
  await api.updateProject("p", data);
  assert.equal(saved.content, undefined);
  assert.equal(saved.privateNotes, "Secret internal notes");
});
test("project preparation failure returns an error without invalidating public pages", async t => {
  t.mock.method(console, "error", () => {});
  const api = actions({ findUnique: async () => { throw new Error("database offline"); } });
  assert.match((await api.updateProject("p", form())).error, /Failed to update/);
  assert.deepEqual(api.paths, []);
});
test("project mutations require authentication before database access", async () => {
  const api = actions({ findUnique: async () => assert.fail("unexpected database access") }, async () => { throw new Error("unauthorized"); });
  await assert.rejects(api.updateProject("p", form()), /unauthorized/);
});
