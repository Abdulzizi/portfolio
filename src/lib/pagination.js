/**
 * Normalize URL input before computing an offset. Repeated parameters and
 * non-decimal strings are invalid; clamp valid pages to the available records.
 * @param {string | string[] | undefined} value
 * @param {number} count
 * @param {number} pageSize
 */
export function paginate(value, count, pageSize = 20) {
  if (!Number.isSafeInteger(pageSize) || pageSize < 1) throw new RangeError("Invalid page size");
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("Invalid record count");
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  const requested = typeof value === "string" && /^[1-9]\d*$/.test(value) ? Number(value) : 1;
  const page = Number.isSafeInteger(requested) ? Math.min(requested, totalPages) : 1;
  return { page, totalPages, pageSize, skip: (page - 1) * pageSize };
}
