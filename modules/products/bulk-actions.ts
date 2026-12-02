import { prisma } from "@/lib/prisma";

export type BulkAction =
  | { type: "brand"; brandId: string }
  | { type: "category"; categoryId: string }
  | { type: "active"; value: boolean }
  | {
      type: "price";
      mode: "percent" | "amount";
      direction: "up" | "down";
      value: number;
    };

export type BulkActionValidation =
  | { ok: true; ids: string[]; action: BulkAction }
  | { ok: false; message: string };

export type BulkActionOutcome = {
  changed: number;
  skipped: number;
  skipReason: string;
};

const MAX_IDS = 200;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function validateBulkAction(input: unknown): BulkActionValidation {
  const raw = isRecord(input) ? input : {};

  const ids = Array.isArray(raw.ids)
    ? [...new Set(raw.ids.map(str).filter((s) => s && s.length <= 50))]
    : [];
  if (ids.length === 0) return { ok: false, message: "কোনো প্রোডাক্ট বাছাই করা হয়নি।" };
  if (ids.length > MAX_IDS) {
    return { ok: false, message: `একবারে সর্বোচ্চ ${MAX_IDS}টা বাছাই করা যায়।` };
  }

  const a = isRecord(raw.action) ? raw.action : {};
  const type = str(a.type);

  if (type === "brand") {
    const brandId = str(a.brandId);
    if (!brandId || brandId.length > 50) return { ok: false, message: "ব্র্যান্ড বাছাই করুন।" };
    return { ok: true, ids, action: { type, brandId } };
  }
  if (type === "category") {
    const categoryId = str(a.categoryId);
    if (!categoryId || categoryId.length > 50) {
      return { ok: false, message: "ক্যাটাগরি বাছাই করুন।" };
    }
    return { ok: true, ids, action: { type, categoryId } };
  }
  if (type === "active") {
    return { ok: true, ids, action: { type, value: a.value === true } };
  }
  if (type === "price") {
    const mode = str(a.mode);
    const direction = str(a.direction);
    const valueText = str(a.value);
    if ((mode !== "percent" && mode !== "amount") || (direction !== "up" && direction !== "down")) {
      return { ok: false, message: "দাম বদলের ধরন ঠিক নেই।" };
    }
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(valueText) || Number(valueText) <= 0) {
      return { ok: false, message: "দাম বদলের সংখ্যা সঠিক দিন (০-এর বেশি)।" };
    }
    const value = Number(valueText);
    if (mode === "percent" && direction === "down" && value >= 100) {
      return { ok: false, message: "১০০%-এর বেশি কমানো যায় না।" };
    }
    return { ok: true, ids, action: { type, mode, direction, value } };
  }
  return { ok: false, message: "কাজের ধরন ঠিক নেই।" };
}

export async function applyBulkAction(
  ids: string[],
  action: BulkAction
): Promise<BulkActionOutcome> {
  if (action.type === "brand") {
    const brand = await prisma.brand.findUnique({
      where: { id: action.brandId },
      select: { id: true },
    });
    if (!brand) throw new Error("ব্র্যান্ড পাওয়া যায়নি।");
    const r = await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { brandId: action.brandId },
    });
    return { changed: r.count, skipped: ids.length - r.count, skipReason: "" };
  }

  if (action.type === "category") {
    const category = await prisma.category.findUnique({
      where: { id: action.categoryId },
      select: { id: true },
    });
    if (!category) throw new Error("ক্যাটাগরি পাওয়া যায়নি।");
    const r = await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { categoryId: action.categoryId },
    });
    return { changed: r.count, skipped: ids.length - r.count, skipReason: "" };
  }

  if (action.type === "active") {
    let okIds = ids;
    let skipped = 0;
    if (action.value) {
      // দাম ০ থাকলে চালু করা যাবে না
      const bad = await prisma.product.findMany({
        where: { id: { in: ids }, variants: { some: { price: { lte: 0 } } } },
        select: { id: true },
      });
      const badSet = new Set(bad.map((b) => b.id));
      okIds = ids.filter((id) => !badSet.has(id));
      skipped = ids.length - okIds.length;
    }
    const r = await prisma.product.updateMany({
      where: { id: { in: okIds } },
      data: { isActive: action.value },
    });
    return {
      changed: r.count,
      skipped,
      skipReason: skipped > 0 ? "দাম ০ বা ফাঁকা" : "",
    };
  }

  // দাম বদল: শুধু ১টা ভ্যারিয়ান্টওয়ালা প্রোডাক্টে
  const products = await prisma.product.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      variants: { select: { id: true, price: true, comparePrice: true } },
    },
  });

  const updates: ReturnType<typeof prisma.productVariant.update>[] = [];
  for (const p of products) {
    if (p.variants.length !== 1) continue;
    const v = p.variants[0];
    const old = Number(v.price);
    const delta =
      action.mode === "percent" ? (old * action.value) / 100 : action.value;
    const raw = action.direction === "up" ? old + delta : old - delta;
    const next = action.mode === "percent" ? Math.round(raw) : Math.round(raw * 100) / 100;
    if (!(next > 0) || next > 99999999) continue;

    // কাটা দাম দামের চেয়ে বেশি থাকতে হবে, নইলে সরিয়ে দিই
    const compare = v.comparePrice ? Number(v.comparePrice) : null;
    updates.push(
      prisma.productVariant.update({
        where: { id: v.id },
        data: {
          price: next.toFixed(2),
          comparePrice: compare !== null && compare > next ? compare.toFixed(2) : null,
        },
      })
    );
  }

  if (updates.length > 0) await prisma.$transaction(updates);
  const skipped = ids.length - updates.length;
  return {
    changed: updates.length,
    skipped,
    skipReason: skipped > 0 ? "একাধিক ভ্যারিয়ান্ট বা দাম ০-এর নিচে যেত" : "",
  };
}