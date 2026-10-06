export type SearchParams = Record<string, string | string[] | undefined>;

export function singleParam(value: string | string[] | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

export function buildBrowseHref(path: string, values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && String(value).trim()) params.set(key, String(value));
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function normalizeBrowseText(value: string, maxLength = 100) {
  return value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, maxLength);
}
