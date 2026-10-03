import test from "node:test";
import assert from "node:assert/strict";
import { readingTime, parseContent } from "./content-metrics.js";

test("reading minutes use nested text and ignore image URLs and metadata", () => {
  assert.equal(readingTime({type:"doc",content:[{type:"paragraph",content:[{type:"text",text:Array(201).fill("word").join(" ")}]},{type:"image",attrs:{src:"irrelevant"}}]}), 2);
  assert.equal(readingTime({type:"doc",content:[]}), null);
  assert.equal(readingTime({type:"doc",content:[{type:"text",text:"hello"}]}), 1);
});
test("content parser accepts documents and rejects malformed or scalar inputs", () => {
  assert.deepEqual(parseContent('{"type":"doc","content":[]}'), {type:"doc",content:[]});
  for (const raw of [null,"", "invalid", "[]", '"text"', '{"type":"image"}']) assert.equal(parseContent(raw), undefined);
});
