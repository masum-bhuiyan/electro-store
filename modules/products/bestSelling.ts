import { prisma } from "@/lib/prisma";
import type { ProductListItem } from "@/modules/products/queries";

// ঢাকার আজকের তারিখ (র‍্যান্ডম তালিকা দিনে একবার বদলাবে)
function dhakaDay(): string {
  return new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// একই seed হলে একই ক্রমে সাজায়, তাই রিফ্রেশে তালিকা লাফায় না
function seededShuffle<T>(list: T[], seed: string): T[] {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  const rnd = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// আইডির ক্রম ধরে চালু প্রোডাক্ট কার্ডের তথ্য আনে
async function productsByIds(ids: string[]): Promise<ProductListItem[]> {
  if (ids.length === 0) return [];

  const products = await prisma.product.findMany({
    where: { id: { in: ids }, isActive: true },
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
  const byId = new Map(products.map((p) => [p.id, p]));

  const items: ProductListItem[] = [];
  for (const id of ids) {
    const p = byId.get(id);
    if (!p) continue;

    const sorted = [...p.variants].sort((a, b) => Number(a.price) - Number(b.price));
    const chosen = sorted.find((v) => v.stock > 0) ?? sorted[0];

    items.push({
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
    });
  }
  return items;
}

// সবচেয়ে বেশি বিক্রি হওয়া প্রোডাক্টের আইডি (অনলাইন + দোকান)
async function topSoldProductIds(limit: number): Promise<string[]> {
  const [online, shop] = await Promise.all([
    prisma.orderItem.groupBy({
      by: ["variantId"],
      where: { order: { status: { not: "CANCELLED" } } },
      _sum: { quantity: true },
    }),
    prisma.saleItem.groupBy({
      by: ["variantId"],
      where: { sale: { status: "CONFIRMED" } },
      _sum: { quantity: true },
    }),
  ]);

  const perVariant = new Map<string, number>();
  for (const r of [...online, ...shop]) {
    perVariant.set(r.variantId, (perVariant.get(r.variantId) ?? 0) + (r._sum.quantity ?? 0));
  }
  if (perVariant.size === 0) return [];

  const variants = await prisma.productVariant.findMany({
    where: { id: { in: [...perVariant.keys()] } },
    select: { id: true, productId: true },
  });

  const perProduct = new Map<string, number>();
  for (const v of variants) {
    perProduct.set(v.productId, (perProduct.get(v.productId) ?? 0) + (perVariant.get(v.id) ?? 0));
  }

  // বন্ধ প্রোডাক্ট বাদ যাবে, তাই দরকারের চেয়ে বেশি আনি
  return [...perProduct.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit * 3)
    .map(([id]) => id);
}

export async function getRandomProducts(
  count: number,
  excludeIds: string[],
  salt: string
): Promise<ProductListItem[]> {
  const rows = await prisma.product.findMany({
    where: {
      isActive: true,
      id: { notIn: excludeIds },
      variants: { some: { price: { gt: 0 } } },
    },
    select: { id: true },
    take: 500,
  });
  const ids = seededShuffle(
    rows.map((r) => r.id),
    `${dhakaDay()}-${salt}`
  ).slice(0, count);
  return productsByIds(ids);
}

// আসল বিক্রি আগে; ঘাটতি থাকলে র‍্যান্ডম দিয়ে ভরে
export async function getBestSelling(count: number): Promise<ProductListItem[]> {
  const soldIds = await topSoldProductIds(count);
  const sold = (await productsByIds(soldIds)).slice(0, count);

  if (sold.length >= count) return sold;
  const fill = await getRandomProducts(
    count - sold.length,
    sold.map((p) => p.id),
    "best"
  );
  return [...sold, ...fill];
}