import { test } from "node:test";
import assert from "node:assert/strict";
import { renderContent } from "./render-content.ts";

const doc = (...content) => ({ type: "doc", content });
const paragraph = (text, marks) => ({
  type: "paragraph",
  content: [{ type: "text", text, ...(marks ? { marks } : {}) }],
});

test("valid TipTap content renders in Node without a browser", () => {
  assert.equal(typeof window, "undefined");
  assert.equal(renderContent(doc(paragraph("A real article"))), "<p>A real article</p>");
});

test("article text is escaped and executable links are removed", () => {
  const html = renderContent(doc(paragraph('<script>alert("x")</script>', [
    { type: "link", attrs: { href: "javascript:alert(1)" } },
  ])));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("javascript:"));
  assert.ok(!html.includes("<script>"));
});

test("images preserve alt text and reject unsafe sources", () => {
  const html = renderContent(doc({ type: "image", attrs: {
    src: "https://example.com/photo.jpg", alt: 'A "photo"', onerror: "alert(1)",
  } }));
  assert.match(html, /alt="A &quot;photo&quot;"/);
  assert.ok(!html.includes("onerror"));
  const unsafe = renderContent(doc({ type: "image", attrs: {
    src: "data:image/svg+xml,<svg onload=alert(1)>", alt: "Unsafe",
  } }));
  assert.ok(!unsafe.includes("data:"));
});

test("empty and invalid documents return the safe placeholder signal", () => {
  assert.equal(renderContent(null), null);
  assert.equal(renderContent(doc()), null);
  assert.equal(renderContent(doc({ type: "unknown-node" })), null);
});
