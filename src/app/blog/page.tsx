import { paginate } from "@/lib/pagination";
import { Pagination } from "@/components/Pagination";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { PublicFooter } from "@/components/PublicFooter";
import { formatDate } from "@/lib/format-date";
import { BlogFilters } from "@/components/public/BlogFilters";
import { buildBrowseHref, normalizeBrowseText, singleParam, type SearchParams } from "@/lib/public-browse";

async function resolveBlogFilters(params: SearchParams) {
  const query = normalizeBrowseText(singleParam(params.q));
  const tagInput = normalizeBrowseText(singleParam(params.tag), 80);
  const matchingTag = tagInput ? await prisma.tag.findFirst({
    where: { slug: tagInput, posts: { some: { post: { status: "published" } } } },
    select: { slug: true },
  }) : null;
  const selectedTag = matchingTag?.slug ?? "";
  const where = {
    status: "published" as const,
    ...(query ? { OR: [
      { title: { contains: query, mode: "insensitive" as const } },
      { excerpt: { contains: query, mode: "insensitive" as const } },
    ] } : {}),
    ...(selectedTag ? { tags: { some: { tag: { slug: selectedTag } } } } : {}),
  };

  return { query, selectedTag, where };
}

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const params = await searchParams;
  const { query, selectedTag, where } = await resolveBlogFilters(params);
  const count = await prisma.post.count({ where });
  const { page } = paginate(params.page, count);
  const url = buildBrowseHref("/blog", { q: query, tag: selectedTag, page: page > 1 ? page : undefined });
  return {
  title: "Blog",
  description: "Things I learned while making software behave.",
  alternates: { canonical: url },
  openGraph: { title: "Blog | A. J. Azizi", description: "Things I learned while making software behave.", url, type: "website" },
  twitter: { card: "summary_large_image", title: "Blog | A. J. Azizi", description: "Things I learned while making software behave." },
};
}

export const revalidate = 60;

export default async function BlogPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const { query, selectedTag, where } = await resolveBlogFilters(params);
  const tags = await prisma.tag.findMany({
    where: { posts: { some: { post: { status: "published" } } } },
    select: { slug: true, name: true },
    orderBy: { name: "asc" },
  });
  const count = await prisma.post.count({ where });
  const { page, pageSize, totalPages, skip } = paginate(params.page, count);
  const posts = await prisma.post.findMany({
    where,
    orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    skip,
    take: pageSize,
    select: { id: true, slug: true, title: true, excerpt: true, readingTime: true, publishedAt: true, tags: { select: { tag: { select: { id: true, name: true } } } } },
  });

  return (
    <div className="public-page blog-page">
      <TopBar />
      <main className="blog-main">
        <header className="public-hero public-hero-notes">
          <p className="public-kicker">Notes / thinking in public</p>
          <h1>Loose thoughts,<br /><i>held together.</i></h1>
          <p className="public-deck">Things I learned while making software behave.</p>
          <p className="public-count">
            {count === 0
              ? "No entries"
              : `${String(count).padStart(2, "0")} entries`}
          </p>
        </header>

        <BlogFilters query={query} tags={tags} selectedTag={selectedTag} />

        <section className="public-note-list blog-list" aria-label="Notes">
          {posts.length === 0 ? (
            <div className="public-note-empty">
              <span className="blog-empty-ttl">{query || selectedTag ? "No posts match these filters." : "No posts yet, still writing."}</span>
            </div>
          ) : (
            <div className="public-note-items">
              {posts.map((post) => (
                <Link key={post.id} href={`/blog/${post.slug}`} className="public-note">
                  <div className="public-note-top">
                    <h2>{post.title}</h2>
                    {post.readingTime && (
                      <span>{post.readingTime} min read</span>
                    )}
                  </div>

                  {post.excerpt && (
                    <p>{post.excerpt}</p>
                  )}

                  <div className="public-note-meta">
                    {post.publishedAt && (
                      <span>{formatDate(post.publishedAt)}</span>
                    )}
                    {post.tags.length > 0 && (
                      <span className="public-note-tags">
                        {post.tags.map(({ tag }) => (
                          <span key={tag.id}>{tag.name}</span>
                        ))}
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
        <Pagination page={page} totalPages={totalPages} href="/blog" query={{ q: query, tag: selectedTag }} />
      </main>

      <PublicFooter />
    </div>
  );
}
