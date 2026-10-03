import assert from "node:assert/strict";
import test from "node:test";
import { paginate } from "./pagination.js";

test("pagination bounds offsets to available records", () => {
  assert.deepEqual(paginate("2", 45), { page: 2, totalPages: 3, pageSize: 20, skip: 20 });
  assert.deepEqual(paginate("99999", 45), { page: 3, totalPages: 3, pageSize: 20, skip: 40 });
  assert.deepEqual(paginate("2", 0), { page: 1, totalPages: 1, pageSize: 20, skip: 0 });
  assert.equal(paginate("3", 40).page, 2);
});

test("malformed or repeated page parameters select the first page", () => {
  for (const value of [undefined, "", "0", "-1", "1.5", "NaN", "Infinity", "2e1", "0x2", " 2 ", "02", "9007199254740992", ["2"], ["2", "3"]]) {
    assert.equal(paginate(value, 100).page, 1, String(value));
  }
});

test("pagination rejects invalid database count and page size", () => {
  for (const count of [-1, NaN, 1.5]) assert.throws(() => paginate("1", count), RangeError);
  for (const size of [0, -1, Infinity, 1.5]) assert.throws(() => paginate("1", 10, size), RangeError);
});
