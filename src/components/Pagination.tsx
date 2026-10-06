import Link from "next/link";
import { buildBrowseHref } from "@/lib/public-browse";

export function Pagination({ page, totalPages, href, query = {} }: { page: number; totalPages: number; href: string; query?: Record<string, string | undefined> }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" style={{ display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "center", marginTop: "32px" }}>
      {page > 1 && <Link href={buildBrowseHref(href, { ...query, page: page - 1 })} rel="prev">← Previous</Link>}
      <span>Page {page} of {totalPages}</span>
      {page < totalPages && <Link href={buildBrowseHref(href, { ...query, page: page + 1 })} rel="next">Next →</Link>}
    </nav>
  );
}
