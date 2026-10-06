import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { HomePage } from "@/components/HomePage";

export const metadata: Metadata = {
  title: "A. J. Azizi | Solo Developer",
  alternates: { canonical: "/" },
};

export const revalidate = 60;

export default async function Page() {
  const [rawSettings, capabilities, projectCount, allProjects, posts] = await Promise.all([
    prisma.siteSettings.findUnique({ where: { id: "singleton" } }),
    prisma.capability.findMany({ orderBy: { order: "asc" } }),
    prisma.project.count({ where: { visibility: "published" } }),
    prisma.project.findMany({
      where: { visibility: "published" },
      orderBy: [{ isFeatured: "desc" }, { year: "desc" }],
      take: 12,
      select: {
        id: true,
        slug: true,
        name: true,
        kind: true,
        year: true,
        tint: true,
        artVariant: true,
        stack: true,
        status: true,
        isFeatured: true,
      },
    }),
    prisma.post.findMany({
      where: { status: "published" },
      orderBy: { publishedAt: "desc" },
      take: 3,
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        readingTime: true,
        publishedAt: true,
      },
    }),
  ]);

  const settings = rawSettings
    ? {
        socialLinks: rawSettings.socialLinks as Record<string, string> | null,
      }
    : null;
  const featuredProjects = allProjects.filter((project) => project.isFeatured).slice(0, 3);
  const featuredIds = new Set(featuredProjects.map((project) => project.id));

  return (
    <HomePage
      settings={settings}
      capabilities={capabilities}
      projects={allProjects.filter((project) => !featuredIds.has(project.id))}
      featuredProjects={featuredProjects}
      publishedProjectCount={projectCount}
      posts={posts}
    />
  );
}
