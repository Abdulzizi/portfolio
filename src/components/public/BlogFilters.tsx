import Link from "next/link";

export function BlogFilters({
  query,
  tags,
  selectedTag,
}: {
  query: string;
  tags: { slug: string; name: string }[];
  selectedTag: string;
}) {
  return (
    <form action="/blog" method="get" className="browse-filters blog-filters" aria-label="Search article titles and excerpts, then filter by topic">
      <label className="browse-search">
        <span>Search titles &amp; excerpts</span>
        <input type="search" name="q" defaultValue={query} placeholder="Title or excerpt" maxLength={100} />
      </label>
      <label>
        <span>Topic</span>
        <select name="tag" defaultValue={selectedTag}>
          <option value="">All topics</option>
          {tags.map((tag) => <option key={tag.slug} value={tag.slug}>{tag.name}</option>)}
        </select>
      </label>
      <button type="submit">Search</button>
      <Link href="/blog">Clear</Link>
    </form>
  );
}
