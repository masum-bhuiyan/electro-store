import { isAllowedImageUrl } from "@/lib/images";

export type BlogInput = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isPublished: boolean;
};

export type BlogValidation =
  | { ok: true; data: BlogInput }
  | { ok: false; errors: Record<string, string> };

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function validateBlog(raw: unknown): BlogValidation {
  const r = (raw ?? {}) as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const title = str(r.title);
  const slug = str(r.slug).toLowerCase();
  const excerpt = str(r.excerpt);
  const content = typeof r.content === "string" ? r.content.trim() : "";
  const coverImage = str(r.coverImage);
  const seoTitle = str(r.seoTitle);
  const seoDescription = str(r.seoDescription);

  if (title.length < 3 || title.length > 150) {
    errors.title = "শিরোনাম ৩ থেকে ১৫০ অক্ষরের মধ্যে দিন।";
  }
  if (!SLUG_RE.test(slug) || slug.length > 100) {
    errors.slug =
      "slug শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও - দিয়ে লিখুন (যেমন: best-soldering-iron)।";
  }
  if (excerpt.length < 10 || excerpt.length > 300) {
    errors.excerpt = "সারাংশ ১০ থেকে ৩০০ অক্ষরের মধ্যে দিন।";
  }
  if (content.length < 20 || content.length > 50000) {
    errors.content = "লেখা কমপক্ষে ২০ অক্ষর, সর্বোচ্চ ৫০,০০০ অক্ষর।";
  }
  if (coverImage && !isAllowedImageUrl(coverImage)) {
    errors.coverImage = "ছবির লিংক Cloudinary-র https:// লিংক হতে হবে।";
  }
  if (seoTitle.length > 70) {
    errors.seoTitle = "SEO শিরোনাম সর্বোচ্চ ৭০ অক্ষর।";
  }
  if (seoDescription.length > 170) {
    errors.seoDescription = "SEO বিবরণ সর্বোচ্চ ১৭০ অক্ষর।";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    data: {
      title,
      slug,
      excerpt,
      content,
      coverImage: coverImage || null,
      seoTitle: seoTitle || null,
      seoDescription: seoDescription || null,
      isPublished: r.isPublished === true,
    },
  };
}