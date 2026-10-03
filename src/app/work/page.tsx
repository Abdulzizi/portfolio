import { paginate } from "@/lib/pagination";
import { Pagination } from "@/components/Pagination";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { PublicFooter } from "@/components/PublicFooter";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }): Promise<Metadata> {
  const pageInput = (await searchParams).page;
  const count = await prisma.project.count({ where: { visibility: "published" } });
  const { page } = paginate(pageInput, count);
  const url = page > 1 ? `/work?page=${page}` : "/work";
  return {
  title: "Work",
  description: "Products, experiments, and systems by A. J. Azizi.",
  alternates: { canonical: url },
  openGraph: { title: "Work | A. J. Azizi", description: "Products, experiments, and systems by A. J. Azizi.", url, type: "website" },
  twitter: { card: "summary_large_image", title: "Work | A. J. Azizi", description: "Products, experiments, and systems by A. J. Azizi." },
};
}

export const revalidate = 60;

export default async function WorkPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const pageInput = (await searchParams).page;
  const count = await prisma.project.count({ where: { visibility: "published" } });
  const { page, pageSize, totalPages, skip } = paginate(pageInput, count);
  const projects = await prisma.project.findMany({
    where: { visibility: "published" },
    orderBy: [{ year: "desc" }, { id: "desc" }],
    skip,
    take: pageSize,
    select: { id: true, slug: true, name: true, kind: true, year: true, tint: true },
  });

  return (
    <div className="public-page work-page">
      <TopBar />
      <main className="work-main">
        <header className="public-hero public-hero-work">
          <p className="public-kicker">Case files / selected and shipped</p>
          <h1>Work worth<br /><i>keeping.</i></h1>
          <p className="public-deck">A record of products, experiments, and systems—with the decisions left in.</p>
          <p className="public-count">
            {count === 0
              ? "No entries"
              : `${String(count).padStart(2, "0")} entries`}
          </p>
        </header>

        <section className="public-list work-list" aria-label="Projects">
          <div className="public-list-head"><span>No.</span><span>Project</span><span>Type</span><span>Year</span></div>
          <div className="public-rows">
            {projects.length === 0 ? (
              <div className="public-row public-empty">
                <span>/</span>
                <strong>
                  No projects yet, currently building.
                </strong>
                <span /><span />
              </div>
            ) : (
              projects.map((p, i) => (
                <Link key={p.id} href={`/work/${p.slug}`} className="public-row" style={{ "--row-accent": p.tint || "var(--lab-orange)" } as React.CSSProperties}>
                  <span>{String((page - 1) * pageSize + i + 1).padStart(2, "0")}</span>
                  <strong>{p.name}</strong>
                  <span>{p.kind || "Project"}</span>
                  <span>{p.year}</span>
                </Link>
              ))
            )}
          </div>
        </section>
        <Pagination page={page} totalPages={totalPages} href="/work" />
      </main>

      <PublicFooter />
    </div>
  );
}
