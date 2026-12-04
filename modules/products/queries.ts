import { prisma } from "@/lib/prisma";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import type { WholesaleData } from "@/lib/wholesale";

export type ProductListItem = {
  id: string;
  name: string;
  slug: string;
  brandName: string;
  categoryName: string;
  image: string | null;
  price: number;
  comparePrice: number | null;
  inStock: boolean;
  variant: DefaultVariant | null;
};
export type DefaultVariant = {
  id: string;
  sku: string;
  color: string | null;
  storage: string | null;
  price: number;
  comparePrice: number | null;
  stock: number;
};

// প্রতি পেজে কয়টা প্রোডাক্ট দেখাব। এখন পরীক্ষার জন্য ২, দিনের শেষে ১২ করব
export const PAGE_SIZE = 40;

export type ProductFilters = {
  q?: string;
  category?: string;
  brand?: string;
  page?: number;
  featured?: boolean;
};

export type ProductListResult = {
  items: ProductListItem[];
  total: number;
  page: number;
  totalPages: number;
};

export async function getProducts(
  filters: ProductFilters = {}
): Promise<ProductListResult> {
  // শুরুতে শর্ত শুধু একটা: প্রোডাক্ট চালু থাকতে হবে
  const where: Prisma.ProductWhereInput = { isActive: true };

  // সার্চ: নাম, মডেল বা ব্র্যান্ডের নামে মিললেই চলবে
  const q = filters.q?.trim();
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { model: { contains: q, mode: "insensitive" } },
      { brand: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

    // প্যারেন্ট ক্যাটাগরি হলে তার সাব-ক্যাটাগরির প্রোডাক্টও আসবে
  if (filters.category) {
    where.category = {
      OR: [{ slug: filters.category }, { parent: { slug: filters.category } }],
    };
  }
  if (filters.brand) where.brand = { slug: filters.brand };
  if (filters.featured) where.isFeatured = true;

  // পেজ ভাগ: আগে মোট কয়টা মিলল গুনি
  const total = await prisma.product.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page ?? 1), totalPages);

  const products = await prisma.product.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      brand: true,
      category: true,
           variants: {
        select: {
          id: true,
          sku: true,
          color: true,
          storage: true,
          price: true,
          comparePrice: true,
          stock: true,
        },
      },
    },
  });

    const items: ProductListItem[] = products.map((p) => {
    // ডিফল্ট ভ্যারিয়ান্ট: কম দামের মধ্যে যেটার স্টক আছে; কোনোটার না থাকলে সবচেয়ে কম দামেরটা
    const sorted = [...p.variants].sort(
      (a, b) => Number(a.price) - Number(b.price)
    );
    const chosen = sorted.find((v) => v.stock > 0) ?? sorted[0];

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      brandName: p.brand.name,
      categoryName: p.category.name,
      image: p.images[0] ?? null,
      price: chosen ? Number(chosen.price) : 0,
      comparePrice: chosen?.comparePrice ? Number(chosen.comparePrice) : null,
      inStock: p.variants.some((v) => v.stock > 0),
      variant: chosen
        ? {
            id: chosen.id,
            sku: chosen.sku,
            color: chosen.color,
            storage: chosen.storage,
            price: Number(chosen.price),
            comparePrice: chosen.comparePrice ? Number(chosen.comparePrice) : null,
            stock: chosen.stock,
          }
        : null,
    };
  });

  return { items, total, page, totalPages };
}

// ফিল্টারের ড্রপডাউনে কোন কোন ক্যাটাগরি ও ব্র্যান্ড দেখাব
export async function getFilterOptions() {
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { name: true, slug: true },
    }),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { name: true, slug: true },
    }),
  ]);

  return { categories, brands };
}
export type ProductVariantItem = WholesaleData & {
  id: string;
  sku: string;
  color: string | null;
  storage: string | null;
  price: number;
  comparePrice: number | null;
  stock: number;
};

export type ProductDetail = {
  id: string;
  name: string;
  slug: string;
  description: string;
  model: string | null;
  brandName: string;
  categoryName: string;
  images: string[];
  categorySlug: string;
  specs: Record<string, string>;
  warrantyMonths: number;
  variants: ProductVariantItem[];
};

// cache() দিয়ে মুড়ে দিলাম, যাতে একই অনুরোধে একই প্রোডাক্ট দুইবার ডাটাবেস থেকে না আনে
export const getProductBySlug = cache(
  async (slug: string): Promise<ProductDetail | null> => {
    const p = await prisma.product.findFirst({
      where: { slug, isActive: true },
      include: {
        brand: true,
        category: true,
        variants: { orderBy: { price: "asc" } },
      },
    });

    if (!p) return null;

    // specs ডাটাবেসে JSON আকারে আছে, এখানে সাধারণ "নাম: মান" তালিকায় বদলে নিচ্ছি
    const specs: Record<string, string> = {};
    if (p.specs && typeof p.specs === "object" && !Array.isArray(p.specs)) {
      for (const [key, value] of Object.entries(p.specs)) {
        specs[key] = String(value);
      }
    }

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      model: p.model,
      brandName: p.brand.name,
      categoryName: p.category.name,
      images: p.images,
      categorySlug: p.category.slug,
      specs,
      warrantyMonths: p.warrantyMonths,
      variants: p.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        color: v.color,
        storage: v.storage,
        price: Number(v.price),
        comparePrice: v.comparePrice ? Number(v.comparePrice) : null,
        stock: v.stock,
        wholesaleQty1: v.wholesaleQty1,
        wholesalePrice1: v.wholesalePrice1 ? Number(v.wholesalePrice1) : null,
        wholesaleQty2: v.wholesaleQty2,
        wholesalePrice2: v.wholesalePrice2 ? Number(v.wholesalePrice2) : null,
      })),
    };
  }
);
export type SearchSuggestion = {
  name: string;
  slug: string;
  brandName: string;
  price: number;
};

export async function getSearchSuggestions(
  q: string
): Promise<SearchSuggestion[]> {
  const term = q.trim();
  if (!term) return [];

  const products = await prisma.product.findMany({
    where: {
      isActive: true,
      OR: [
        // নামের শুরু মিললে
        { name: { startsWith: term, mode: "insensitive" } },
        // নামের মাঝের কোনো শব্দের শুরু মিললে (শব্দের আগে ফাঁকা থাকে)
        { name: { contains: " " + term, mode: "insensitive" } },
        // ব্র্যান্ডের নামের শুরু মিললে
        { brand: { name: { startsWith: term, mode: "insensitive" } } },
      ],
    },
    orderBy: { name: "asc" },
    take: 6,
    select: {
      name: true,
      slug: true,
      brand: { select: { name: true } },
      variants: { select: { price: true } },
    },
  });

  return products.map((p) => ({
    name: p.name,
    slug: p.slug,
    brandName: p.brand.name,
    price: Math.min(...p.variants.map((v) => Number(v.price))),
  }));
}
// সাইটম্যাপের জন্য: চালু প্রোডাক্টের slug ও শেষ বদলের সময়
export async function getSitemapProducts(): Promise<
  { slug: string; updatedAt: Date }[]
> {
  return prisma.product.findMany({
    where: { isActive: true },
    select: { slug: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
    take: 5000,
  });
}
// একই ক্যাটাগরির অন্য প্রোডাক্ট (বর্তমানটি বাদে)
export async function getRelatedProducts(
  categorySlug: string,
  excludeId: string,
  limit = 4
): Promise<ProductListItem[]> {
  const { items } = await getProducts({ category: categorySlug });
  return items.filter((i) => i.id !== excludeId).slice(0, limit);
}
// কার্টের ড্রয়ারে "Customers also buy": কার্টের পণ্যের ক্যাটাগরি থেকে, না পেলে নতুন প্রোডাক্ট
export async function getSuggestedProducts(
  variantIds: string[],
  limit = 3
): Promise<ProductListItem[]> {
  const rows = await prisma.productVariant.findMany({
    where: { id: { in: variantIds } },
    select: {
      productId: true,
      product: { select: { category: { select: { slug: true } } } },
    },
  });

  const seen = new Set(rows.map((r) => r.productId));
  const slugs = [...new Set(rows.map((r) => r.product.category.slug))].slice(0, 3);
  const picked: ProductListItem[] = [];

  function take(list: ProductListItem[]) {
    for (const p of list) {
      if (picked.length >= limit) return;
      if (seen.has(p.id) || !p.inStock || !p.variant) continue;
      seen.add(p.id);
      picked.push(p);
    }
  }

  for (const slug of slugs) {
    if (picked.length >= limit) break;
    take((await getProducts({ category: slug })).items);
  }
  if (picked.length < limit) take((await getProducts({})).items);

  return picked;
}