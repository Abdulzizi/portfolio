import test from "node:test";
import assert from "node:assert/strict";
import { loadActionModule } from "./action-test-loader.mjs";
import { isRedirectError } from "./action-helpers.js";

function actions(task) {
  const paths = [];
  return { ...loadActionModule("../app/actions/tasks.ts", {
    "@/lib/db": { prisma: { task } },
    "next/cache": { revalidatePath: path => paths.push(path) },
    "@/lib/auth": { requireAuth: async () => {} },
    "@/lib/action-helpers": { isRedirectError },
  }), paths };
}
test("task toggle scopes both reads and writes to its project and invalidates its editor", async () => {
  const queries = [];
  const api = actions({ findUnique: async query => { queries.push(query); return { status: "todo" }; }, update: async query => { queries.push(query); } });
  assert.equal(await api.toggleTaskStatus("t", "p"), undefined);
  assert.deepEqual(queries, [{ where: { id: "t", projectId: "p" } }, { where: { id: "t", projectId: "p" }, data: { status: "doing" } }]);
  assert.deepEqual(api.paths, ["/admin/projects/p"]);
});
test("task delete database failures return visible errors and don't invalidate", async t => {
  t.mock.method(console, "error", () => {});
  const api = actions({ delete: async query => { assert.deepEqual(query.where, { id: "t", projectId: "p" }); throw new Error("database offline"); } });
  assert.match((await api.deleteTask("t", "p")).error, /Failed to delete/);
  assert.deepEqual(api.paths, []);
});
test("task from a different project cannot be toggled", async () => {
  const api = actions({ findUnique: async () => null, update: async () => assert.fail("unexpected write") });
  assert.equal((await api.toggleTaskStatus("t", "wrong-project")).error, "Task not found");
  assert.deepEqual(api.paths, []);
});
