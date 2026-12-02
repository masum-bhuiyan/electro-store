import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { MAX_STOCK } from "@/modules/inventory/validation";
import { ADMIN_PAGE_SIZE, ADMIN_PAGE_SIZES } from "@/modules/products/admin";

export type SetupVariantRow = {
  variantId: string;
  productName: string;
  sku: string;
  label: string;
  stock: number;
  costPrice: number | null;
  // ক্রয় এন্ট্রি থাকলে সেটআপে বদলানো যাবে না
  locked: boolean;
};

export type SetupList = {
  items: SetupVariantRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export async function getSetupVariants(params: {
  q?: string;
  page?: number;
  pageSize?: number;
}): Promise<SetupList> {
  const where: Prisma.ProductVariantWhereInput = {};
  const q = params.q?.trim();
  if (q) {
    where.OR = [
      { sku: { contains: q, mode: "insensitive" } },
      { barcode: { contains: q, mode: "insensitive" } },
      { product: { name: { contains: q, mode: "insensitive" } } },
      { product: { brand: { name: { contains: q, mode: "insensitive" } } } },
    ];
  }

  const pageSize = (ADMIN_PAGE_SIZES as readonly number[]).includes(params.pageSize ?? 0)
    ? (params.pageSize as number)
    : ADMIN_PAGE_SIZE;

  const total = await prisma.productVariant.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, params.page ?? 1), totalPages);

  const variants = await prisma.productVariant.findMany({
    where,
    orderBy: [{ product: { name: "asc" } }, { sku: "asc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      sku: true,
      color: true,
      storage: true,
      stock: true,
      costPrice: true,
      product: { select: { name: true } },
      _count: { select: { purchaseItems: true } },
    },
  });

  const items: SetupVariantRow[] = variants.map((v) => ({
    variantId: v.id,
    productName: v.product.name,
    sku: v.sku,
    label: [v.color, v.storage].filter(Boolean).join(" / "),
    stock: v.stock,
    costPrice: v.costPrice ? Number(v.costPrice) : null,
    locked: v._count.purchaseItems > 0,
  }));

  return { items, total, page, pageSize, totalPages };
}

// ---------- যাচাই ও সেভ ----------

export type SetupRowInput = {
  variantId: string;
  stock: number;
  // null মানে কেনা দাম বদলাবে না
  costPrice: number | null;
};

export type SetupValidation =
  | { ok: true; rows: SetupRowInput[] }
  | { ok: false; message: string; errors: Record<string, string> };

const MAX_ROWS = 200;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function validateSetupRows(input: unknown): SetupValidation {
  const list = Array.isArray(input) ? input : [];
  if (list.length === 0) return { ok: false, message: "কোনো বদল নেই।", errors: {} };
  if (list.length > MAX_ROWS) {
    return { ok: false, message: `একবারে সর্বোচ্চ ${MAX_ROWS}টা সারি সেভ করা যায়।`, errors: {} };
  }

  const errors: Record<string, string> = {};
  const rows: SetupRowInput[] = [];
  const seen = new Set<string>();

  for (const item of list) {
    const r = isRecord(item) ? item : {};
    const variantId = str(r.variantId);
    if (!variantId || variantId.length > 50) {
      return { ok: false, message: "তথ্যে সমস্যা আছে, পেজ রিফ্রেশ করুন।", errors: {} };
    }
    if (seen.has(variantId)) continue;
    seen.add(variantId);

    const stockText = str(r.stock);
    if (!/^\d{1,7}$/.test(stockText) || Number(stockText) > MAX_STOCK) {
      errors[variantId] = "স্টক ০ থেকে ১০,০০,০০০ এর মধ্যে সংখ্যা দিন";
      continue;
    }

    let costPrice: number | null = null;
    const costText = str(r.costPrice);
    if (costText) {
      if (!/^\d{1,8}(\.\d{1,2})?$/.test(costText) || Number(costText) <= 0) {
        errors[variantId] = "ক্রয় মূল্য ঠিক নেই (০-এর বেশি, দশমিকের পর সর্বোচ্চ ২ অঙ্ক)";
        continue;
      }
      costPrice = Number(costText);
    }

    rows.push({ variantId, stock: Number(stockText), costPrice });
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, message: "কিছু সারিতে ভুল আছে, কিছুই সেভ হয়নি।", errors };
  }
  return { ok: true, rows };
}

// transaction-এর ভেতরে throw করলে সব আগের অবস্থায় ফেরে
class SetupError extends Error {}

export type SetupSaveResult =
  | { ok: true; changed: number }
  | { ok: false; message: string };

export async function saveSetupRows(
  rows: SetupRowInput[],
  byName: string
): Promise<SetupSaveResult> {
  // লক সবসময় একই ক্রমে (variantId অনুযায়ী), যাতে deadlock না হয়
  const sorted = [...rows].sort((a, b) => a.variantId.localeCompare(b.variantId));

  try {
    const changed = await prisma.$transaction(
      async (tx) => {
        let count = 0;
        for (const r of sorted) {
          await tx.$queryRaw`SELECT id FROM "ProductVariant" WHERE id = ${r.variantId} FOR UPDATE`;

          const v = await tx.productVariant.findUnique({
            where: { id: r.variantId },
            select: {
              sku: true,
              stock: true,
              costPrice: true,
              _count: { select: { purchaseItems: true } },
            },
          });
          if (!v) throw new SetupError("একটা ভ্যারিয়ান্ট পাওয়া যায়নি। পেজ রিফ্রেশ করুন।");
          if (v._count.purchaseItems > 0) {
            throw new SetupError(
              `${v.sku}-এ ক্রয় এন্ট্রি আছে, তাই এখানে বদলানো যাবে না। স্টক পেজ বা ক্রয় ব্যবহার করুন।`
            );
          }

          const data: Prisma.ProductVariantUpdateInput = {};
          if (
            r.costPrice !== null &&
            (v.costPrice === null || Number(v.costPrice) !== r.costPrice)
          ) {
            data.costPrice = r.costPrice.toFixed(2);
          }
          const delta = r.stock - v.stock;
          if (delta !== 0) data.stock = r.stock;
          if (Object.keys(data).length === 0) continue;

          await tx.productVariant.update({ where: { id: r.variantId }, data });
          if (delta !== 0) {
            await tx.stockMovement.create({
              data: {
                variantId: r.variantId,
                change: delta,
                reason: "ADJUSTMENT",
                note: `প্রাথমিক স্টক (বাল্ক সেটআপ) — ${byName}`,
              },
            });
          }
          count++;
        }
        return count;
      },
      { maxWait: 5000, timeout: 30000 }
    );
    return { ok: true, changed };
  } catch (e) {
    if (e instanceof SetupError) return { ok: false, message: e.message };
    console.error("saveSetupRows failed:", e);
    return { ok: false, message: "সেভ করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।" };
  }
}