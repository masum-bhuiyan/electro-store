import { prisma } from "@/lib/prisma";
import type { BlogInput } from "./validation";

export type BlogResult =
  | { ok: true; id: string }
  | { ok: false; message: string; errors?: Record<string, string> };

const SLUG_TAKEN = {
  ok: false as const,
  message: "এই slug-এ আরেকটা পোস্ট আছে।",
  errors: { slug: "এই slug আগে ব্যবহার হয়েছে, অন্যটা দিন।" },
};

export async function createBlogPost(
  input: BlogInput,
  authorName: string
): Promise<BlogResult> {
  try {
    const exists = await prisma.blogPost.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (exists) return SLUG_TAKEN;

    const created = await prisma.blogPost.create({
      data: {
        ...input,
        authorName,
        publishedAt: input.isPublished ? new Date() : null,
      },
      select: { id: true },
    });
    return { ok: true, id: created.id };
  } catch (e) {
    console.error("createBlogPost failed:", e);
    return { ok: false, message: "সেভ করা যায়নি। আবার চেষ্টা করুন।" };
  }
}

export async function updateBlogPost(
  id: string,
  input: BlogInput
): Promise<BlogResult> {
  try {
    const existing = await prisma.blogPost.findUnique({
      where: { id },
      select: { id: true, publishedAt: true },
    });
    if (!existing) return { ok: false, message: "পোস্টটা পাওয়া যায়নি।" };

    const clash = await prisma.blogPost.findFirst({
      where: { slug: input.slug, id: { not: id } },
      select: { id: true },
    });
    if (clash) return SLUG_TAKEN;

    await prisma.blogPost.update({
      where: { id },
      data: {
        ...input,
        // প্রথমবার প্রকাশের তারিখটাই থাকে, লুকিয়ে আবার প্রকাশ করলেও বদলায় না
        publishedAt:
          input.isPublished && !existing.publishedAt
            ? new Date()
            : existing.publishedAt,
      },
    });
    return { ok: true, id };
  } catch (e) {
    console.error("updateBlogPost failed:", e);
    return { ok: false, message: "সেভ করা যায়নি। আবার চেষ্টা করুন।" };
  }
}