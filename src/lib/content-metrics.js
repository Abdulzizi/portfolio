/** Parse an optional TipTap document without accepting arbitrary JSON values. */
export function parseContent(raw) {
  if (typeof raw !== "string" || !raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) && parsed.type === "doc"
      ? parsed : undefined;
  } catch { return undefined; }
}

/** Estimate reading minutes from text nodes only; images and attributes aren't words. */
export function readingTime(content) {
  const texts = [];
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (typeof node.text === "string") texts.push(node.text);
    if (Array.isArray(node.content)) node.content.forEach(visit);
  }
  visit(content);
  const words = texts.join(" ").trim().split(/\s+/u).filter(Boolean).length;
  return words ? Math.max(1, Math.ceil(words / 200)) : null;
}
