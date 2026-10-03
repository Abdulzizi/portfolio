import Link from "next/link";

export function Pagination({ page, totalPages, href }: { page: number; totalPages: number; href: string }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" style={{ display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "center", marginTop: "32px" }}>
      {page > 1 && <Link href={`${href}?page=${page - 1}`} rel="prev">← Previous</Link>}
      <span>Page {page} of {totalPages}</span>
      {page < totalPages && <Link href={`${href}?page=${page + 1}`} rel="next">Next →</Link>}
    </nav>
  );
}
