import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { renderContent } from "@/lib/render-content";
import { jsonLdScript } from "@/lib/json-ld";
import { formatDate } from "@/lib/format-date";
import { TopBar } from "@/components/TopBar";
import { PublicFooter } from "@/components/PublicFooter";
import { ArticleReadingTools, type ArticleHeading } from "@/components/ArticleReadingTools";

function addHeadingAnchors(html: string): { html: string; headings: ArticleHeading[] } {
  const headings: ArticleHeading[] = [];
  const used = new Map<string, number>();
  const withIds = html.replace(/<(h[23])>([\s\S]*?)<\/\1>/g, (_match, tag: string, inner: string) => {
    const label = inner.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
    const base = label.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    const id = count === 1 ? base : `${base}-${count}`;
    headings.push({ id, label, level: tag === "h2" ? 2 : 3 });
    return `<${tag} id="${id}">${inner}</${tag}>`;
  });
  return { html: withIds, headings };
}

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  const post = await prisma.post.findUnique({
    where: { slug, status: "published" },
    select: { title: true, excerpt: true, publishedAt: true },
  });

  if (!post) {
    return {};
  }

  return {
    alternates: { canonical: `/blog/${slug}` },
    title: post.title,
    description: post.excerpt ?? undefined,
    openGraph: {
      url: `/blog/${slug}`,
      title: post.title,
      description: post.excerpt ?? undefined,
      siteName: "A. J. Azizi",
      locale: "en_US",
      type: "article",
      publishedTime: post.publishedAt?.toISOString(),
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt ?? undefined,
    },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const post = await prisma.post.findUnique({
    where: { slug, status: "published" },
    include: { tags: { include: { tag: true } } },
  });

  if (!post) notFound();

  const renderedContent = renderContent(post.content);
  const { html: articleHtml, headings } = renderedContent
    ? addHeadingAnchors(renderedContent)
    : { html: "", headings: [] as ArticleHeading[] };
  const tagIds = post.tags.map(({ tag }) => tag.id);
  const relatedCandidates = tagIds.length > 0
    ? await prisma.post.findMany({
        where: {
          status: "published",
          id: { not: post.id },
          tags: { some: { tagId: { in: tagIds } } },
        },
        orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          slug: true,
          title: true,
          excerpt: true,
          readingTime: true,
          publishedAt: true,
          tags: { where: { tagId: { in: tagIds } }, select: { tagId: true } },
        },
      })
    : [];
  const relatedPosts = relatedCandidates
    .sort((a, b) => b.tags.length - a.tags.length
      || (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0)
      || b.id.localeCompare(a.id))
    .slice(0, 3);

  return (
    <div className="public-page detail-page bp-page">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title,
            description: post.excerpt ?? undefined,
            datePublished: post.publishedAt?.toISOString(),
            dateModified: post.updatedAt.toISOString(),
            author: { "@type": "Person", name: "A. J. Azizi" },
            url: `https://ajazizi.dev/blog/${post.slug}`,
          }),
        }}
      />
      <TopBar />
      <main className="bp-main">
        <header className="detail-hero detail-hero-note">
          <nav className="detail-crumb">
            <Link href="/blog">
              <span aria-hidden="true">&#8592;</span> Blog
            </Link>
            <span>/</span><span>{post.title}</span>
          </nav>

          <h1>{post.title}</h1>

          <div className="detail-byline">
            {post.publishedAt && (
              <span>{formatDate(post.publishedAt)}</span>
            )}
            {post.readingTime && (
              <span>{post.readingTime} min read</span>
            )}
          </div>

          {post.tags.length > 0 && (
            <div className="detail-tags">
              {post.tags.map(({ tag }) => (
                <span key={tag.id}>{tag.name}</span>
              ))}
            </div>
          )}
        </header>

        <section className={`detail-body${headings.length > 1 ? " article-body-with-toc" : ""}`}>
          <ArticleReadingTools headings={headings} />
          {renderedContent ? (
            <article id="article-content" className="bp-prose" dangerouslySetInnerHTML={{ __html: articleHtml }} />
          ) : (
            <div className="bp-placeholder">
              <span className="bp-placeholder-label mono">Article</span>
              <p className="bp-placeholder-note">This article has no body content yet.</p>
            </div>
          )}
        </section>
        {relatedPosts.length > 0 && (
          <aside className="article-related" aria-labelledby="article-related-title">
            <div className="article-related-head">
              <span className="mono">Keep reading</span>
              <h2 id="article-related-title">Related notes</h2>
            </div>
            <div className="article-related-list">
              {relatedPosts.map((related) => (
                <Link key={related.id} href={`/blog/${related.slug}`} className="article-related-card">
                  <span>{related.publishedAt ? formatDate(related.publishedAt) : "Note"}</span>
                  <h3>{related.title}</h3>
                  {related.excerpt && <p>{related.excerpt}</p>}
                  {related.readingTime && <small>{related.readingTime} min read</small>}
                </Link>
              ))}
            </div>
          </aside>
        )}
      </main>

      <PublicFooter />
    </div>
  );
}
