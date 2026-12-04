import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  parseWholesale,
  toWholesale,
  type WholesaleData,
} from "@/lib/wholesale";
import { ADMIN_PAGE_SIZE, ADMIN_PAGE_SIZES } from "@/modules/products/admin";

export type BulkProductRow = {
  id: string;
  name: string;
  memoName: string | null;
  imageUrl: string | null;
  brandName: string;
  categoryName: string;
  isActive: boolean;
  totalStock: number;
  variantCount: number;
  // শুধু ১টা ভ্যারিয়ান্ট থাকলে এগুলো থাকে
  variantId: string | null;
  price: number | null;
  comparePrice: number | null;
    wholesale: WholesaleData | null;
};

export type BulkProductList = {
  items: BulkProductRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export async function getBulkProducts(params: {
  q?: string;
  page?: number;
  pageSize?: number;
}): Promise<BulkProductList> {
  const where: Prisma.ProductWhereInput = {};

  const q = params.q?.trim();
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { memoName: { contains: q, mode: "insensitive" } },
      { slug: { contains: q, mode: "insensitive" } },
      { model: { contains: q, mode: "insensitive" } },
      { brand: { name: { contains: q, mode: "insensitive" } } },
      { variants: { some: { sku: { contains: q, mode: "insensitive" } } } },
    ];
  }

  const pageSize = (ADMIN_PAGE_SIZES as readonly number[]).includes(
    params.pageSize ?? 0
  )
    ? (params.pageSize as number)
    : ADMIN_PAGE_SIZE;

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
      variants: {
        select: {
          id: true,
          price: true,
          comparePrice: true,
          stock: true,
          wholesaleQty1: true,
          wholesalePrice1: true,
          wholesaleQty2: true,
          wholesalePrice2: true,
        },
      },
    },
  });

  const items: BulkProductRow[] = products.map((p) => {
    const single = p.variants.length === 1 ? p.variants[0] : null;
    return {
      id: p.id,
      name: p.name,
      memoName: p.memoName,
      imageUrl: p.images[0] ?? null,
      brandName: p.brand.name,
      categoryName: p.category.name,
      isActive: p.isActive,
      totalStock: p.variants.reduce((sum, v) => sum + v.stock, 0),
      variantCount: p.variants.length,
      variantId: single ? single.id : null,
      price: single ? Number(single.price) : null,
      comparePrice: single?.comparePrice ? Number(single.comparePrice) : null,
            wholesale: single ? toWholesale(single) : null,
    };
  });

  return { items, total, page, pageSize, totalPages };
}

// ---------- সেভ ----------

export type BulkRowInput = {
  productId: string;
  // নাম না বদলালে null
  names: { name: string; memoName: string | null } | null;
  // দাম বা চালু/বন্ধ না বদলালে null
  pricing: {
    variantId: string;
    price: number;
    comparePrice: number | null;
    isActive: boolean;
    wholesale: WholesaleData;
  } | null;
};

export type BulkValidation =
  | { ok: true; rows: BulkRowInput[] }
  | { ok: false; message: string; errors: Record<string, string> };

const MAX_ROWS = 200;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

// সর্বোচ্চ ৮ অঙ্ক, দশমিকের পর সর্বোচ্চ ২ অঙ্ক
function parseMoney(v: string): number | null {
  return /^\d{1,8}(\.\d{1,2})?$/.test(v) ? Number(v) : null;
}

export function validateBulkRows(input: unknown): BulkValidation {
  const list = Array.isArray(input) ? input : [];
  if (list.length === 0) {
    return { ok: false, message: "কোনো বদল নেই।", errors: {} };
  }
  if (list.length > MAX_ROWS) {
    return { ok: false, message: `একবারে সর্বোচ্চ ${MAX_ROWS}টা সারি সেভ করা যায়।`, errors: {} };
  }

  const errors: Record<string, string> = {};
  const rows: BulkRowInput[] = [];
  const seen = new Set<string>();

  for (const item of list) {
    const r = isRecord(item) ? item : {};
    const productId = str(r.productId);
    const variantId = str(r.variantId);
    if (!productId || productId.length > 50 || variantId.length > 50) {
      return { ok: false, message: "তথ্যে সমস্যা আছে, পেজ রিফ্রেশ করে আবার চেষ্টা করুন।", errors: {} };
    }
    if (seen.has(productId)) continue;
    seen.add(productId);

    let names: BulkRowInput["names"] = null;
    if (typeof r.name === "string") {
      const name = str(r.name);
      const memoName = str(r.memoName);
      if (name.length < 2 || name.length > 150) {
        errors[productId] = "Website নাম ২ থেকে ১৫০ অক্ষরের মধ্যে লিখুন";
        continue;
      }
      if (memoName.length > 80) {
        errors[productId] = "মেমো নাম ৮০ অক্ষরের বেশি হতে পারবে না";
        continue;
      }
      names = { name, memoName: memoName || null };
    }

    let pricing: BulkRowInput["pricing"] = null;
    if (variantId) {
      const price = parseMoney(str(r.price));
      if (price === null || price <= 0) {
        errors[productId] = "সঠিক দাম দিন (০-এর বেশি, দশমিকের পর সর্বোচ্চ ২ অঙ্ক)";
        continue;
      }

      let comparePrice: number | null = null;
      const compareText = str(r.comparePrice);
      if (compareText) {
        comparePrice = parseMoney(compareText);
        if (comparePrice === null) {
          errors[productId] = "কাটা দাম ঠিক নেই";
          continue;
        }
        if (comparePrice <= price) {
          errors[productId] = "কাটা দাম বর্তমান দামের চেয়ে বেশি হতে হবে";
          continue;
        }
      }
      const w = parseWholesale(price, r);
      const wholesaleError = Object.values(w.errors)[0];
      if (wholesaleError) {
        errors[productId] = `পাইকারি: ${wholesaleError}`;
        continue;
      }

      pricing = {
        variantId,
        price,
        comparePrice,
        isActive: r.isActive === true,
        wholesale: w.data,
      };
    }

    if (names || pricing) rows.push({ productId, names, pricing });
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "কিছু সারিতে ভুল আছে। লাল লেখাগুলো ঠিক করুন, কিছুই সেভ হয়নি।", errors };
  }
  if (rows.length === 0) {
    return { ok: false, message: "কোনো বদল নেই।", errors: {} };
  }
  return { ok: true, rows };
}

export async function saveBulkRows(rows: BulkRowInput[]): Promise<number> {
  // ডাটাবেস থেকে মিলিয়ে দেখি: ভ্যারিয়ান্টটা ওই প্রোডাক্টেরই এবং প্রোডাক্টে মাত্র ১টা ভ্যারিয়ান্ট
  const found = await prisma.productVariant.findMany({
    where: { id: { in: rows.flatMap((r) => (r.pricing ? [r.pricing.variantId] : [])) } },
    select: {
      id: true,
      productId: true,
      product: { select: { _count: { select: { variants: true } } } },
    },
  });
  const byId = new Map(found.map((v) => [v.id, v]));
  const ops: Prisma.PrismaPromise<unknown>[] = [];

  for (const r of rows) {
    if (r.pricing) {
      const v = byId.get(r.pricing.variantId);
      if (!v || v.productId !== r.productId || v.product._count.variants !== 1) {
        throw new Error("কিছু প্রোডাক্ট বদলে গেছে। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।");
      }
      ops.push(
        prisma.productVariant.update({
          where: { id: r.pricing.variantId },
          data: {
            price: r.pricing.price.toFixed(2),
            comparePrice:
              r.pricing.comparePrice === null ? null : r.pricing.comparePrice.toFixed(2),
            wholesaleQty1: r.pricing.wholesale.wholesaleQty1,
            wholesalePrice1:
              r.pricing.wholesale.wholesalePrice1 === null
                ? null
                : r.pricing.wholesale.wholesalePrice1.toFixed(2),
            wholesaleQty2: r.pricing.wholesale.wholesaleQty2,
            wholesalePrice2:
              r.pricing.wholesale.wholesalePrice2 === null
                ? null
                : r.pricing.wholesale.wholesalePrice2.toFixed(2),
          },
        })
      );
    }
    ops.push(
      prisma.product.update({
        where: { id: r.productId },
        data: {
          ...(r.names ?? {}),
          ...(r.pricing ? { isActive: r.pricing.isActive } : {}),
        },
      })
    );
  }

  await prisma.$transaction(ops);
  return rows.length;
}