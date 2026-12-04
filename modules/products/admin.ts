import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export const ADMIN_PAGE_SIZE = 20;
export const ADMIN_PAGE_SIZES = [20, 50, 100, 200] as const;

export type AdminProductRow = {
  id: string;
  name: string;
  slug: string;
  brandName: string;
  categoryName: string;
  isActive: boolean;
  isFeatured: boolean;
  variantCount: number;
  totalStock: number;
  minPrice: number;
};

export type AdminProductList = {
  items: AdminProductRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type AdminVariant = {
  id: string;
  sku: string;
  barcode: string | null;
  color: string | null;
  storage: string | null;
  price: number;
  comparePrice: number | null;
  wholesaleQty1: number | null;
  wholesalePrice1: number | null;
  wholesaleQty2: number | null;
  wholesalePrice2: number | null;
  costPrice: number | null;
  stock: number;
};

export type AdminProductDetail = {
  id: string;
  name: string;
  memoName: string | null;
  slug: string;
  description: string;
  model: string | null;
  categoryId: string;
  brandId: string;
  warrantyMonths: number;
  isActive: boolean;
  isFeatured: boolean;
  images: string[];
  specs: { key: string; value: string }[];
  variants: AdminVariant[];
};

export type CatalogOptions = {
  categories: { id: string; name: string }[];
  brands: { id: string; name: string }[];
};

export async function getAdminProducts(params: {
  q?: string;
  page?: number;
  pageSize?: number;
}): Promise<AdminProductList> {
  const where: Prisma.ProductWhereInput = {};

  // ব্রাউজার থেকে আসা সংখ্যা বিশ্বাস করি না: শুধু তালিকার মান চলবে
  const pageSize = (ADMIN_PAGE_SIZES as readonly number[]).includes(
    params.pageSize ?? 0
  )
    ? (params.pageSize as number)
    : ADMIN_PAGE_SIZE;

  const q = params.q?.trim();
  if (q) {
    where.OR = [
      { memoName: { contains: q, mode: "insensitive" } },
      { name: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { model: { contains: q, mode: "insensitive" } },
      { brand: { name: { contains: q, mode: "insensitive" } } },
      { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
    ];
  }

  const total = await prisma.product.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, params.page ?? 1), totalPages);

  const products = await prisma.product.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    include: {
      brand: { select: { name: true } },
      category: { select: { name: true } },
      variants: { select: { price: true, stock: true } },
    },
  });

  const items = products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    brandName: p.brand.name,
    categoryName: p.category.name,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    variantCount: p.variants.length,
    totalStock: p.variants.reduce((sum, v) => sum + v.stock, 0),
    minPrice:
      p.variants.length > 0
        ? Math.min(...p.variants.map((v) => Number(v.price)))
        : 0,
  }));

  return { items, total, page, pageSize, totalPages };
}

export async function getAdminProduct(
  id: string
): Promise<AdminProductDetail | null> {
  const p = await prisma.product.findUnique({
    where: { id },
    include: { variants: { orderBy: { sku: "asc" } } },
  });

  if (!p) return null;

  const specs: { key: string; value: string }[] = [];
  if (p.specs && typeof p.specs === "object" && !Array.isArray(p.specs)) {
    for (const [key, value] of Object.entries(p.specs)) {
      specs.push({ key, value: String(value) });
    }
  }

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    memoName: p.memoName,
    description: p.description,
    model: p.model,
    categoryId: p.categoryId,
    brandId: p.brandId,
    warrantyMonths: p.warrantyMonths,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    images: p.images,
    specs,
    variants: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      barcode: v.barcode,
      color: v.color,
      storage: v.storage,
      price: Number(v.price),
      comparePrice: v.comparePrice ? Number(v.comparePrice) : null,
      wholesaleQty1: v.wholesaleQty1,
      wholesalePrice1: v.wholesalePrice1 ? Number(v.wholesalePrice1) : null,
      wholesaleQty2: v.wholesaleQty2,
      wholesalePrice2: v.wholesalePrice2 ? Number(v.wholesalePrice2) : null,
      costPrice: v.costPrice ? Number(v.costPrice) : null,
      stock: v.stock,
    })),
  };
}

export async function getCatalogOptions(): Promise<CatalogOptions> {
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return { categories, brands };
}