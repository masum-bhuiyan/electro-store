import { isAllowedImageUrl } from "@/lib/images";
import { prisma } from "@/lib/prisma";
import { variantLabel } from "@/lib/variant-label";
import { toWholesale, type WholesaleData } from "@/lib/wholesale";

export type ComboAddRow = {
  variantId: string;
  productSlug: string;
  name: string;
  variantLabel: string;
  image: string | null;
  // সাধারণ দাম ও পাইকারি ধাপ
  price: number;
  wholesale: WholesaleData;
};

// কম্বোতে যোগ করার জন্য চালু পণ্য খোঁজা (নাম, ব্র্যান্ড বা SKU)
export async function searchComboAddable(q: string): Promise<ComboAddRow[]> {
  const term = q.trim().slice(0, 50);
  if (term.length < 2) return [];
  const words = term.split(/\s+/).filter(Boolean).slice(0, 5);

  const rows = await prisma.productVariant.findMany({
    where: {
      product: { isActive: true },
      AND: words.map((w) => ({
        OR: [
          { product: { name: { contains: w, mode: "insensitive" as const } } },
          {
            product: {
              brand: { name: { contains: w, mode: "insensitive" as const } },
            },
          },
          { sku: { contains: w, mode: "insensitive" as const } },
        ],
      })),
    },
    orderBy: [{ product: { name: "asc" } }, { sku: "asc" }],
    take: 8,
    include: { product: { select: { name: true, slug: true, images: true } } },
  });

  return rows.map((v) => ({
    variantId: v.id,
    productSlug: v.product.slug,
    name: v.product.name,
    variantLabel: variantLabel(v),
    image: v.product.images.find((src) => isAllowedImageUrl(src)) ?? null,
    price: Number(v.price),
    wholesale: toWholesale(v),
  }));
}