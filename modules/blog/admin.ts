import { prisma } from "@/lib/prisma";

export type AdminBlogRow = {
  id: string;
  title: string;
  slug: string;
  isPublished: boolean;
  publishedAt: string | null;
  updatedAt: string;
  authorName: string;
};

export type AdminBlogDetail = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isPublished: boolean;
};

export async function getAdminBlogPosts(): Promise<AdminBlogRow[]> {
  const rows = await prisma.blogPost.findMany({
    orderBy: [{ updatedAt: "desc" }],
    take: 200,
  });
  return rows.map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    isPublished: p.isPublished,
    publishedAt: p.publishedAt ? p.publishedAt.toISOString() : null,
    updatedAt: p.updatedAt.toISOString(),
    authorName: p.authorName,
  }));
}

export async function getAdminBlogPost(
  id: string
): Promise<AdminBlogDetail | null> {
  const p = await prisma.blogPost.findUnique({ where: { id } });
  if (!p) return null;
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    content: p.content,
    coverImage: p.coverImage,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    isPublished: p.isPublished,
  };
}