import { randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { ProductInput, VariantInput } from "./validation";

export type MutationResult =
  | { ok: true; id: string }
  | { ok: false; message: string; errors?: Record<string, string> };

// transaction-এর ভেতরে এটা throw করলে সব কিছু আগের অবস্থায় ফিরে যায়
class ProductError extends Error {
  errors: Record<string, string>;
  constructor(errors: Record<string, string>, message = "ফর্মের লাল ঘরগুলো ঠিক করুন।") {
    super(message);
    this.errors = errors;
  }
}

function toFailure(e: unknown): Extract<MutationResult, { ok: false }> {
  if (e instanceof ProductError) {
    return { ok: false, message: e.message, errors: e.errors };
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    return {
      ok: false,
      message: "slug বা SKU আগে থেকেই ব্যবহৃত হয়েছে। বদলে আবার চেষ্টা করুন।",
    };
  }
  console.error("product mutation failed:", e);
  return {
    ok: false,
    message: "সংরক্ষণ করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।",
  };
}

function productFields(data: ProductInput) {
  return {
    name: data.name,
    memoName: data.memoName,
    slug: data.slug,
    description: data.description,
    model: data.model,
    images: data.images,
    warrantyMonths: data.warrantyMonths,
    isActive: data.isActive,
    isFeatured: data.isFeatured,
    categoryId: data.categoryId,
    brandId: data.brandId,
  };
}

// SKU এখানে থাকে না। সেটা fillSkus ও সরাসরি কলার বসায়
// includeCost = false হলে কেনা দাম (costPrice) একদম বাদ যায়, তাই ডাটাবেসের পুরোনো মান অক্ষত থাকে
function variantFields(v: VariantInput, includeCost: boolean) {
  const base = {
    barcode: v.barcode,
    color: v.color,
    storage: v.storage,
    price: new Prisma.Decimal(v.price),
    comparePrice: v.comparePrice === null ? null : new Prisma.Decimal(v.comparePrice),
    wholesaleQty1: v.wholesaleQty1,
    wholesalePrice1: v.wholesalePrice1,
    wholesaleQty2: v.wholesaleQty2,
    wholesalePrice2: v.wholesalePrice2,
  };
  if (!includeCost) return base;
  return {
    ...base,
    costPrice: v.costPrice === null ? null : new Prisma.Decimal(v.costPrice),
  };
}

// অস্পষ্ট অক্ষর (I, O) ও 0, 1 বাদ, যাতে হাতে লিখতে ভুল না হয়। মোট ৩২টি অক্ষর
const SKU_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomSkuCode(): string {
  let code = "";
  for (const byte of randomBytes(6)) {
    code += SKU_CHARS[byte % SKU_CHARS.length];
  }
  return `BT-${code}`;
}

// DB-তে ও এই ফর্মে আগে থেকে না থাকা একটা কোড খোঁজে
async function makeUniqueSku(
  tx: Prisma.TransactionClient,
  taken: Set<string>
): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = randomSkuCode();
    if (taken.has(candidate)) continue;
    const clash = await tx.productVariant.findUnique({
      where: { sku: candidate },
      select: { id: true },
    });
    if (!clash) {
      taken.add(candidate);
      return candidate;
    }
  }
  throw new ProductError({}, "SKU বানানো যায়নি। আবার চেষ্টা করুন।");
}

// নতুন ভ্যারিয়ান্টের SKU ফাঁকা থাকলে কোড বসায়। বিদ্যমানের ফাঁকা SKU-তে আগেরটাই থাকে
async function fillSkus(
  tx: Prisma.TransactionClient,
  variants: VariantInput[]
): Promise<VariantInput[]> {
  const taken = new Set<string>();
  for (const v of variants) {
    if (v.sku !== null) taken.add(v.sku);
  }

  const out: VariantInput[] = [];
  for (const v of variants) {
    if (v.sku === null && v.id === null) {
      out.push({ ...v, sku: await makeUniqueSku(tx, taken) });
    } else {
      out.push(v);
    }
  }
  return out;
}

function requireSku(v: VariantInput): string {
  if (v.sku === null) {
    throw new ProductError({}, "SKU বানানো যায়নি। আবার চেষ্টা করুন।");
  }
  return v.sku;
}

// slug, SKU ও ক্যাটাগরি/ব্র্যান্ড যাচাই। productId থাকলে সেই প্রোডাক্টের নিজের তথ্য বাদ
async function checkReferences(
  tx: Prisma.TransactionClient,
  data: ProductInput,
  productId: string | null
) {
  const errors: Record<string, string> = {};

  const slugClash = await tx.product.findFirst({
    where: { slug: data.slug, ...(productId ? { id: { not: productId } } : {}) },
    select: { id: true },
  });
  if (slugClash) errors.slug = "এই slug আগে থেকেই ব্যবহৃত";

  // ফাঁকা SKU (null) বাদ দিয়ে যাচাই
  const typedSkus = data.variants
    .map((v) => v.sku)
    .filter((s): s is string => s !== null);
  const skuRows = await tx.productVariant.findMany({
    where: { sku: { in: typedSkus } },
    select: { id: true, sku: true },
  });
  data.variants.forEach((v, i) => {
    if (v.sku === null) return;
    const hit = skuRows.find((r) => r.sku === v.sku);
    // একই SKU অন্য কোনো ভ্যারিয়ান্টের হলে ভুল (নিজের হলে ঠিক আছে)
    if (hit && hit.id !== v.id) errors[`variants.${i}.sku`] = "এই SKU আগে থেকেই আছে";
  });

  // বারকোড অন্য কোনো ভ্যারিয়ান্টের বারকোড বা SKU-র সাথে মিললে স্ক্যানে গোলমাল হবে
  const codes = data.variants
    .map((v) => v.barcode)
    .filter((b): b is string => b !== null);
  if (codes.length > 0) {
    const codeRows = await tx.productVariant.findMany({
      where: { OR: [{ barcode: { in: codes } }, { sku: { in: codes } }] },
      select: { id: true },
    });
    data.variants.forEach((v, i) => {
      if (v.barcode === null) return;
      const clash = codeRows.some((r) => r.id !== v.id);
      if (clash) errors[`variants.${i}.barcode`] = "এই বারকোড আগে থেকেই আছে";
    });
  }

  const category = await tx.category.findUnique({
    where: { id: data.categoryId },
    select: { id: true },
  });
  if (!category) errors.categoryId = "এই ক্যাটাগরি পাওয়া যায়নি";

  if (!data.brandId) {
    const other =
      (await tx.brand.findFirst({
        where: { name: { equals: "Others", mode: "insensitive" } },
        select: { id: true },
      })) ??
      (await tx.brand.create({
        data: { name: "Others", slug: "others" },
        select: { id: true },
      }));
    data.brandId = other.id;
  } else {
    const brand = await tx.brand.findUnique({
      where: { id: data.brandId },
      select: { id: true },
    });
    if (!brand) errors.brandId = "এই ব্র্যান্ড পাওয়া যায়নি";
  }

  if (Object.keys(errors).length > 0) throw new ProductError(errors);
}

export async function createProduct(data: ProductInput): Promise<MutationResult> {
  const hasSpecs = Object.keys(data.specs).length > 0;

  try {
    const id = await prisma.$transaction(
      async (tx) => {
        await checkReferences(tx, data, null);
        const variants = await fillSkus(tx, data.variants);

        const created = await tx.product.create({
          data: {
            ...productFields(data),
            specs: hasSpecs ? data.specs : undefined,
            variants: {
              create: variants.map((v) => ({
                sku: requireSku(v),
                ...variantFields(v, true),
                stock: v.stock,
              })),
            },
          },
          include: { variants: { select: { id: true, stock: true } } },
        });

        // শুরুর স্টকের ইতিহাস লিখি
        for (const v of created.variants) {
          if (v.stock > 0) {
            await tx.stockMovement.create({
              data: {
                variantId: v.id,
                change: v.stock,
                reason: "PURCHASE",
                note: "Initial stock (admin)",
              },
            });
          }
        }

        return created.id;
      },
      { maxWait: 5000, timeout: 15000 }
    );

    return { ok: true, id };
  } catch (e) {
    return toFailure(e);
  }
}

// canSetCost = false হলে বিদ্যমান ভ্যারিয়ান্টের কেনা দাম ছোঁয়া হয় না
export async function updateProduct(
  id: string,
  data: ProductInput,
  canSetCost: boolean
): Promise<MutationResult> {
  const hasSpecs = Object.keys(data.specs).length > 0;

  try {
    await prisma.$transaction(
      async (tx) => {
        const existing = await tx.product.findUnique({
          where: { id },
          include: { variants: { select: { id: true } } },
        });
        if (!existing) {
          throw new ProductError({}, "প্রোডাক্টটি পাওয়া যায়নি।");
        }

        const ownIds = new Set(existing.variants.map((v) => v.id));
        const submittedIds = new Set<string>();

        for (const v of data.variants) {
          if (v.id) {
            if (!ownIds.has(v.id)) {
              throw new ProductError({}, "ভ্যারিয়ান্টের তথ্যে সমস্যা আছে। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।");
            }
            submittedIds.add(v.id);
          }
        }

        // বিদ্যমান ভ্যারিয়ান্ট মুছে ফেলা যাবে না (স্টকের ইতিহাস ও অর্ডারের সাথে জড়ানো)
        for (const ownId of ownIds) {
          if (!submittedIds.has(ownId)) {
            throw new ProductError(
              {},
              "বিদ্যমান ভ্যারিয়ান্ট মুছা যায় না। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।"
            );
          }
        }

        await checkReferences(tx, data, id);
        const variants = await fillSkus(tx, data.variants);

        await tx.product.update({
          where: { id },
          data: {
            ...productFields(data),
            specs: hasSpecs ? data.specs : Prisma.DbNull,
          },
        });

        for (const v of variants) {
          if (v.id) {
            // বিদ্যমান ভ্যারিয়ান্ট: স্টক ইচ্ছে করে বাদ (আলাদা পেজে বদলাবে)
            // SKU ফাঁকা থাকলে আগেরটাই থাকবে, তাই তখন sku আপডেটে যোগ হয় না
            await tx.productVariant.update({
              where: { id: v.id },
              data: {
                ...variantFields(v, canSetCost),
                ...(v.sku !== null ? { sku: v.sku } : {}),
              },
            });
            
            if (v.stockChange) {
              const { from, to } = v.stockChange;
              // ফর্ম খোলার পর স্টক না বদলালে তবেই নতুন সংখ্যা বসবে
              const changed = await tx.productVariant.updateMany({
                where: { id: v.id, stock: from },
                data: { stock: to },
              });
              if (changed.count !== 1) {
                throw new ProductError(
                  {},
                  "এর মধ্যে স্টক বদলে গেছে (বিক্রয় বা অর্ডার)। পেজ রিফ্রেশ করে আবার দিন।"
                );
              }
              await tx.stockMovement.create({
                data: {
                  variantId: v.id,
                  change: to - from,
                  reason: "ADJUSTMENT",
                  note: "Product edit (owner)",
                },
              });
            }
          } else {
            // নতুন ভ্যারিয়ান্ট: অনুমতি না থাকলে কেনা দাম খালি (null) থাকবে
            const created = await tx.productVariant.create({
              data: {
                productId: id,
                sku: requireSku(v),
                ...variantFields(canSetCost ? v : { ...v, costPrice: null }, true),
                stock: v.stock,
              },
              select: { id: true },
            });
            if (v.stock > 0) {
              await tx.stockMovement.create({
                data: {
                  variantId: created.id,
                  change: v.stock,
                  reason: "PURCHASE",
                  note: "Initial stock (admin)",
                },
              });
            }
          }
        }
      },
      { maxWait: 5000, timeout: 15000 }
    );

    return { ok: true, id };
  } catch (e) {
    return toFailure(e);
  }
}

export async function setProductActive(
  id: string,
  isActive: boolean
): Promise<boolean> {
  const result = await prisma.product.updateMany({
    // দাম ছাড়া পণ্য চালু করা যাবে না
    where: { id, ...(isActive ? { variants: { every: { price: { gt: 0 } } } } : {}) },
    data: { isActive },
  });
  return result.count === 1;
}