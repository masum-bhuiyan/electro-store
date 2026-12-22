import { Prisma } from "@/generated/prisma/client";
import { isAllowedImageUrl } from "@/lib/images";
import { prisma } from "@/lib/prisma";
import { variantLabel } from "@/lib/variant-label";
import { toWholesale, type WholesaleData } from "@/lib/wholesale";

export type ComboLine = {
  variantId: string;
  productSlug: string;
  name: string;
  variantLabel: string;
  image: string | null;
  // প্যাকেজে সেভ করা পরিমাণ ও দাম
  quantity: number;
  packagePrice: number;
  // এখনকার সাধারণ দাম ও পাইকারি ধাপ
  price: number;
  wholesale: WholesaleData;
};

export type ComboSummary = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image: string | null;
  itemCount: number;
  // মূল প্যাকেজের মোট
  total: number;
  // আলাদা আলাদা কিনলে যত লাগত, তার চেয়ে কত সাশ্রয় (০ হলে দেখানো হবে না)
  saving: number;
};

export type ComboDetail = ComboSummary & {
  minPercent: number;
  lines: ComboLine[];
};

const packageSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  coverImage: true,
  minPercent: true,
  items: {
    orderBy: { sortOrder: "asc" },
    select: {
      variantId: true,
      quantity: true,
      unitPrice: true,
      variant: {
        include: {
          product: {
            select: { name: true, slug: true, images: true, isActive: true },
          },
        },
      },
    },
  },
} satisfies Prisma.SalePackageSelect;

type PackageRow = Prisma.SalePackageGetPayload<{ select: typeof packageSelect }>;

// শুধু চালু পণ্যের লাইন ধরা হয়। বন্ধ পণ্য থাকলে মূল মোটেও ধরা হয় না
function build(p: PackageRow): ComboDetail | null {
  const lines: ComboLine[] = [];
  let orig = new Prisma.Decimal(0);
  let separate = new Prisma.Decimal(0);

  for (const i of p.items) {
    if (!i.variant.product.isActive) continue;
    orig = orig.plus(i.unitPrice.mul(i.quantity));
    separate = separate.plus(i.variant.price.mul(i.quantity));
    lines.push({
      variantId: i.variantId,
      productSlug: i.variant.product.slug,
      name: i.variant.product.name,
      variantLabel: variantLabel(i.variant),
      image: i.variant.product.images.find((src) => isAllowedImageUrl(src)) ?? null,
      quantity: i.quantity,
      packagePrice: Number(i.unitPrice),
      price: Number(i.variant.price),
      wholesale: toWholesale(i.variant),
    });
  }
  if (lines.length === 0) return null;

  const cover =
    p.coverImage && isAllowedImageUrl(p.coverImage)
      ? p.coverImage
      : (lines.find((l) => l.image)?.image ?? null);

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    image: cover,
    itemCount: lines.length,
    total: Number(orig),
    saving: Math.max(0, Number(separate.minus(orig))),
    minPercent: p.minPercent,
    lines,
  };
}

export async function getWebsiteCombos(): Promise<ComboSummary[]> {
  const rows = await prisma.salePackage.findMany({
    where: { isActive: true, showOnWebsite: true },
    orderBy: { name: "asc" },
    take: 50,
    select: packageSelect,
  });
  const out: ComboSummary[] = [];
  for (const r of rows) {
    const d = build(r);
    if (d) {
      const { minPercent, lines, ...summary } = d;
      void minPercent;
      void lines;
      out.push(summary);
    }
  }
  return out;
}

export async function getWebsiteComboBySlug(
  slug: string
): Promise<ComboDetail | null> {
  const row = await prisma.salePackage.findFirst({
    where: { slug, isActive: true, showOnWebsite: true },
    select: packageSelect,
  });
  return row ? build(row) : null;
}