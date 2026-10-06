import { paginate } from "@/lib/pagination";
import { Pagination } from "@/components/Pagination";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { PublicFooter } from "@/components/PublicFooter";
import { ProjectFilters } from "@/components/public/ProjectFilters";
import { buildBrowseHref, normalizeBrowseText, singleParam, type SearchParams } from "@/lib/public-browse";
import { projectArtVariant } from "@/lib/project-art-variant";
import { cache } from "react";

type ProjectBrowseOptions = { years: number[]; kinds: string[]; technologies: string[] };
type ResolvedProjectFilters = { year: string; kind: string; technology: string; featured: boolean };

const getProjectBrowseOptions = cache(async (): Promise<ProjectBrowseOptions> => {
  const [yearOptions, kindOptions, technologyOptions] = await Promise.all([
    prisma.project.groupBy({
      by: ["year"],
      where: { visibility: "published" },
      orderBy: { year: "desc" },
    }),
    prisma.project.groupBy({
      by: ["kind"],
      where: { visibility: "published", kind: { not: null } },
      orderBy: { kind: "asc" },
    }),
    prisma.$queryRaw<Array<{ technology: string }>>`
      SELECT DISTINCT item.technology AS technology
      FROM projects
      CROSS JOIN LATERAL unnest(stack) AS item(technology)
      WHERE visibility = 'published'
      ORDER BY technology ASC
    `,
  ]);
  return {
    years: yearOptions.map(({ year }) => year),
    kinds: kindOptions.flatMap(({ kind }) => kind?.trim() ? [kind] : []),
    technologies: technologyOptions.map(({ technology }) => technology),
  };
});

function resolveProjectFilters(params: SearchParams, options: ProjectBrowseOptions): ResolvedProjectFilters {
  const yearInput = singleParam(params.year);
  const kindInput = normalizeBrowseText(singleParam(params.kind), 60);
  const technologyInput = normalizeBrowseText(singleParam(params.technology), 60);
  return {
    year: /^\d{4}$/.test(yearInput) && options.years.includes(Number(yearInput)) ? yearInput : "",
    kind: options.kinds.includes(kindInput) ? kindInput : "",
    technology: options.technologies.includes(technologyInput) ? technologyInput : "",
    featured: singleParam(params.featured) === "1",
  };
}

function projectWhere(filters: ResolvedProjectFilters) {
  return {
    visibility: "published" as const,
    ...(filters.year ? { year: Number(filters.year) } : {}),
    ...(filters.kind ? { kind: filters.kind } : {}),
    ...(filters.technology ? { stack: { has: filters.technology } } : {}),
    ...(filters.featured ? { isFeatured: true } : {}),
  };
}

function projectSummary(content: unknown): string {
  if (!content || typeof content !== "object") return "";
  const root = content as { content?: unknown };
  const blocks = Array.isArray(root.content) ? root.content : [];
  const readText = (value: unknown): string => {
    if (!value || typeof value !== "object") return "";
    const node = value as { text?: unknown; content?: unknown };
    const own = typeof node.text === "string" ? node.text : "";
    const children = Array.isArray(node.content) ? node.content.map(readText).filter(Boolean).join(" ") : "";
    return [own, children].filter(Boolean).join(" ");
  };
  const firstParagraph = blocks.find((block) => Boolean(block && typeof block === "object" && (block as { type?: unknown }).type === "paragraph"));
  const text = (firstParagraph ? readText(firstParagraph) : blocks.map(readText).filter(Boolean).join(" ")).replace(/\s+/g, " ").trim();
  if (text.length <= 170) return text;
  const shortened = text.slice(0, 167).replace(/\s+\S*$/, "").trimEnd();
  return `${shortened || text.slice(0, 167).trimEnd()}…`;
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const params = await searchParams;
  const filters = resolveProjectFilters(params, await getProjectBrowseOptions());
  const count = await prisma.project.count({ where: projectWhere(filters) });
  const { page } = paginate(params.page, count);
  const url = buildBrowseHref("/work", {
    year: filters.year,
    kind: filters.kind,
    technology: filters.technology,
    featured: filters.featured ? 1 : undefined,
    page: page > 1 ? page : undefined,
  });
  return {
  title: "Work",
  description: "Products, experiments, and systems by A. J. Azizi.",
  alternates: { canonical: url },
  openGraph: { title: "Work | A. J. Azizi", description: "Products, experiments, and systems by A. J. Azizi.", url, type: "website" },
  twitter: { card: "summary_large_image", title: "Work | A. J. Azizi", description: "Products, experiments, and systems by A. J. Azizi." },
};
}

export const revalidate = 60;

export default async function WorkPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const { years, kinds, technologies } = await getProjectBrowseOptions();
  const filters = resolveProjectFilters(params, { years, kinds, technologies });
  const where = projectWhere(filters);
  const count = await prisma.project.count({ where });
  const { page, pageSize, totalPages, skip } = paginate(params.page, count);
  const projects = await prisma.project.findMany({
    where,
    orderBy: [{ year: "desc" }, { id: "desc" }],
    skip,
    take: pageSize,
    select: { id: true, slug: true, name: true, kind: true, year: true, tint: true, artVariant: true, stack: true, content: true, isFeatured: true },
  });
  const projectsWithSummary = projects.map((project) => ({
    ...project,
    summary: projectSummary(project.content),
  }));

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

        <ProjectFilters
          years={years}
          kinds={kinds}
          technologies={technologies}
          selectedYear={filters.year}
          selectedKind={filters.kind}
          selectedTechnology={filters.technology}
          featuredOnly={filters.featured}
        />

        <section className="public-list work-list" aria-label="Projects">
          <div className="public-list-head work-list-head"><span>No.</span><span>Preview</span><span>Project / summary / stack</span><span>Year</span></div>
          <div className="public-rows">
            {projects.length === 0 ? (
              <div className="public-row public-empty">
                <span>/</span>
                <strong>
                  {filters.year || filters.kind || filters.technology || filters.featured ? "No projects match these filters." : "No projects yet, currently building."}
                </strong>
                <span /><span />
              </div>
            ) : (
              projectsWithSummary.map((p, i) => (
                <Link key={p.id} href={`/work/${p.slug}`} className="public-row work-project-row" style={{ "--row-accent": p.tint || "var(--lab-orange)", "--card-accent": p.tint || "var(--lab-orange)" } as React.CSSProperties}>
                  <span className="work-row-number">{String((page - 1) * pageSize + i + 1).padStart(2, "0")}</span>
                  <span className={`feed-project-art work-row-art feed-art-${projectArtVariant(p.slug, p.artVariant)}`} aria-hidden="true">
                    <i /><i /><i /><b>{p.name.slice(0, 2).toUpperCase()}</b>
                  </span>
                  <span className="work-row-copy">
                    <span className="work-row-meta"><span>{p.kind || "Project"}</span>{p.isFeatured && <span className="work-row-featured">Featured</span>}</span>
                    <strong>{p.name}</strong>
                    {p.summary && <span className="work-row-summary">{p.summary}</span>}
                    <span className="work-row-stack">{p.stack.length ? p.stack.slice(0, 5).map((item) => <span key={item}>{item}</span>) : <span>Case file</span>}{p.stack.length > 5 && <span>+{p.stack.length - 5}</span>}</span>
                  </span>
                  <span className="work-row-year">{p.year}<b aria-hidden="true">↗</b></span>
                </Link>
              ))
            )}
          </div>
        </section>
        <Pagination page={page} totalPages={totalPages} href="/work" query={{ year: filters.year, kind: filters.kind, technology: filters.technology, featured: filters.featured ? "1" : "" }} />
      </main>

      <PublicFooter />
    </div>
  );
}
