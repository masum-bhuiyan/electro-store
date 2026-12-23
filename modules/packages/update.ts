import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { PackageResult } from "@/modules/packages/admin";
import type {
  PackageLinesInput,
  PackageSettingsInput,
} from "@/modules/packages/validation";

export async function updatePackageSettings(
  id: string,
  data: PackageSettingsInput
): Promise<PackageResult> {
  const existing = await prisma.salePackage.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return { ok: false, message: "প্যাকেজটা পাওয়া যায়নি।" };

  // চালু অবস্থায় একই নামে আরেকটা চালু প্যাকেজ থাকলে সার্চে গুলিয়ে যাবে
  if (data.isActive) {
    const sameName = await prisma.salePackage.findFirst({
      where: {
        id: { not: id },
        isActive: true,
        name: { equals: data.name, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (sameName) {
      return { ok: false, message: "এই নামে আরেকটা চালু প্যাকেজ আছে। অন্য নাম দিন।" };
    }
  }

  await prisma.salePackage.update({
    where: { id },
    data: {
      name: data.name,
      description: data.description,
      coverImage: data.coverImage,
      minPercent: data.minPercent,
      showOnWebsite: data.showOnWebsite,
      isActive: data.isActive,
    },
  });

  return { ok: true, id };
}

// প্যাকেজের সব লাইন নতুন তালিকা দিয়ে বদলানো (এক transaction-এ)
export async function updatePackageLines(
  id: string,
  data: PackageLinesInput
): Promise<PackageResult> {
  const existing = await prisma.salePackage.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) return { ok: false, message: "প্যাকেজটা পাওয়া যায়নি।" };

  // সব পণ্য সত্যিই আছে এবং চালু কি না
  const ids = data.items.map((i) => i.variantId);
  const found = await prisma.productVariant.findMany({
    where: { id: { in: ids } },
    select: { id: true, product: { select: { isActive: true } } },
  });
  if (found.length !== ids.length) {
    return {
      ok: false,
      message: "কিছু পণ্য এখন আর নেই। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।",
    };
  }
  // বন্ধ পণ্য শুধু আগে থেকে থাকলে রাখা যায়, নতুন করে বন্ধ পণ্য যোগ করা যায় না
  const currentRows = await prisma.salePackageItem.findMany({
    where: { packageId: id },
    select: { variantId: true },
  });
  const current = new Set(currentRows.map((r) => r.variantId));
  const addedInactive = found.some(
    (f) => !f.product.isActive && !current.has(f.id)
  );
  if (addedInactive) {
    return { ok: false, message: "বন্ধ থাকা পণ্য নতুন করে যোগ করা যায় না।" };
  }

  await prisma.$transaction(async (tx) => {
    await tx.salePackageItem.deleteMany({ where: { packageId: id } });
    await tx.salePackageItem.createMany({
      data: data.items.map((it, index) => ({
        packageId: id,
        variantId: it.variantId,
        quantity: it.quantity,
        unitPrice: new Prisma.Decimal(it.unitPrice),
        sortOrder: index,
      })),
    });
    await tx.salePackage.update({ where: { id }, data: {} });
  });

  return { ok: true, id };
}