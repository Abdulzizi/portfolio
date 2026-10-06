import type { ReactNode } from "react";
import Link from "next/link";
import { buildBrowseHref } from "@/lib/public-browse";

export function ProjectFilters({
  years,
  kinds,
  technologies,
  selectedYear,
  selectedKind,
  selectedTechnology,
  featuredOnly,
}: {
  years: number[];
  kinds: string[];
  technologies: string[];
  selectedYear: string;
  selectedKind: string;
  selectedTechnology: string;
  featuredOnly: boolean;
}) {
  const activeFilters = [
    ...(selectedYear ? [{ key: "year", label: `Year: ${selectedYear}` }] : []),
    ...(selectedKind ? [{ key: "kind", label: `Type: ${selectedKind}` }] : []),
    ...(selectedTechnology ? [{ key: "technology", label: `Tech: ${selectedTechnology}` }] : []),
    ...(featuredOnly ? [{ key: "featured", label: "Featured only" }] : []),
  ];
  const hrefWithout = (removed: string) => buildBrowseHref("/work", {
    year: removed === "year" ? undefined : selectedYear,
    kind: removed === "kind" ? undefined : selectedKind,
    technology: removed === "technology" ? undefined : selectedTechnology,
    featured: removed === "featured" || !featuredOnly ? undefined : "1",
  });

  return (
    <>
      <form action="/work" method="get" className="browse-filters" aria-label="Filter projects">
        <label>
          <span>Year</span>
          <select name="year" defaultValue={selectedYear}>
            <option value="">All years</option>
            {years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
        </label>
        <label>
          <span>Type</span>
          <select name="kind" defaultValue={selectedKind}>
            <option value="">All types</option>
            {kinds.map((kind) => <option key={kind} value={kind}>{kind}</option>)}
          </select>
        </label>
        <label>
          <span>Technology</span>
          <select name="technology" defaultValue={selectedTechnology}>
            <option value="">All technologies</option>
            {technologies.map((technology) => <option key={technology} value={technology}>{technology}</option>)}
          </select>
        </label>
        <label className="browse-check">
          <input type="checkbox" name="featured" value="1" defaultChecked={featuredOnly} />
          <span>Featured only</span>
        </label>
        <button type="submit">Apply filters</button>
        <Link href="/work">Clear</Link>
      </form>
      {activeFilters.length > 0 && (
        <nav className="browse-active" aria-label="Active project filters">
          <span>Filtering by</span>
          {activeFilters.map((filter) => (
            <Link key={filter.key} href={hrefWithout(filter.key)} aria-label={`Remove ${filter.label} filter`}>
              {filter.label}<span aria-hidden="true"> ×</span>
            </Link>
          ))}
          <Link className="browse-active-clear" href="/work">Clear all</Link>
        </nav>
      )}
    </>
  );
}

export function FeaturedProjects({ children }: { children: ReactNode }) {
  return <section className="featured-projects" aria-labelledby="featured-projects-title">
    <div><p className="public-kicker">Selected / 01—</p><h2 id="featured-projects-title">Featured work</h2></div>
    <div className="featured-project-grid">{children}</div>
  </section>;
}
