import { randomBytes } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import type { PackageInput } from "@/modules/packages/validation";

export type PackageResult =
  | { ok: true; id: string }
  | { ok: false; message: string };

export type PackageSearchRow = {
  id: string;
  name: string;
  itemCount: number;
};

export type PackageItemRow = {
  variantId: string;
  quantity: number;
  unitPrice: number;
};

// ইংরেজি নাম থেকে লিংকের অংশ। বাংলা নাম হলে "package" হবে। শেষে র‍্যান্ডম অংশ থাকায় কখনো মেলে না
function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "package"}-${randomBytes(3).toString("hex")}`;
}

export async function createPackage(
  data: PackageInput
): Promise<PackageResult> {
  // একই নামে চালু প্যাকেজ থাকলে সার্চে গুলিয়ে যাবে
  const sameName = await prisma.salePackage.findFirst({
    where: { name: { equals: data.name, mode: "insensitive" }, isActive: true },
    select: { id: true },
  });
  if (sameName) {
    return { ok: false, message: "এই নামে একটা প্যাকেজ আগেই আছে। অন্য নাম দিন।" };
  }

  // সব পণ্য সত্যিই আছে কি না
  const ids = data.items.map((i) => i.variantId);
  const found = await prisma.productVariant.count({ where: { id: { in: ids } } });
  if (found !== ids.length) {
    return { ok: false, message: "কিছু পণ্য এখন আর নেই। পাতা রিফ্রেশ করে আবার চেষ্টা করুন।" };
  }

  const created = await prisma.salePackage.create({
    data: {
      name: data.name,
      slug: makeSlug(data.name),
      items: {
        create: data.items.map((it, index) => ({
          variantId: it.variantId,
          quantity: it.quantity,
          unitPrice: new Prisma.Decimal(it.unitPrice),
          sortOrder: index,
        })),
      },
    },
    select: { id: true },
  });

  return { ok: true, id: created.id };
}

// POS সার্চ বক্সের জন্য: নাম মিললে সর্বোচ্চ ৫টা চালু প্যাকেজ
export async function searchPackages(q: string): Promise<PackageSearchRow[]> {
  const term = q.trim().slice(0, 50);
  if (term.length < 1) return [];

  const rows = await prisma.salePackage.findMany({
    where: { isActive: true, name: { contains: term, mode: "insensitive" } },
    orderBy: { name: "asc" },
    take: 5,
    select: { id: true, name: true, _count: { select: { items: true } } },
  });

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    itemCount: r._count.items,
  }));
}

// প্যাকেজ বাছলে তার লাইনগুলো। পণ্যের নাম ব্রাউজারের catalog থেকে মেলানো হবে
export async function getPackageItems(
  id: string
): Promise<PackageItemRow[] | null> {
  const pkg = await prisma.salePackage.findUnique({
    where: { id },
    select: {
      isActive: true,
      items: {
        orderBy: { sortOrder: "asc" },
        select: { variantId: true, quantity: true, unitPrice: true },
      },
    },
  });
  if (!pkg || !pkg.isActive) return null;

  return pkg.items.map((i) => ({
    variantId: i.variantId,
    quantity: i.quantity,
    unitPrice: Number(i.unitPrice),
  }));
}