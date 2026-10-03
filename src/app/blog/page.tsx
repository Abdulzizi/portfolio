import { paginate } from "@/lib/pagination";
import { Pagination } from "@/components/Pagination";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { TopBar } from "@/components/TopBar";
import { PublicFooter } from "@/components/PublicFooter";
import { formatDate } from "@/lib/format-date";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }): Promise<Metadata> {
  const pageInput = (await searchParams).page;
  const count = await prisma.post.count({ where: { status: "published" } });
  const { page } = paginate(pageInput, count);
  const url = page > 1 ? `/blog?page=${page}` : "/blog";
  return {
  title: "Blog",
  description: "Things I learned while making software behave.",
  alternates: { canonical: url },
  openGraph: { title: "Blog | A. J. Azizi", description: "Things I learned while making software behave.", url, type: "website" },
  twitter: { card: "summary_large_image", title: "Blog | A. J. Azizi", description: "Things I learned while making software behave." },
};
}

export const revalidate = 60;

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  const pageInput = (await searchParams).page;
  const count = await prisma.post.count({ where: { status: "published" } });
  const { page, pageSize, totalPages, skip } = paginate(pageInput, count);
  const posts = await prisma.post.findMany({
    where: { status: "published" },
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

        <section className="public-note-list blog-list" aria-label="Notes">
          {posts.length === 0 ? (
            <div className="public-note-empty">
              <span className="blog-empty-ttl">No posts yet, still writing.</span>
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
        <Pagination page={page} totalPages={totalPages} href="/blog" />
      </main>

      <PublicFooter />
    </div>
  );
}
