import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { variantLabel } from "@/modules/orders/preview-cart";

export type AdminPackageRow = {
  id: string;
  name: string;
  itemCount: number;
  // লাইনগুলোর যোগফল। মোট দাম কোথাও জমা থাকে না
  total: number;
  showOnWebsite: boolean;
  isActive: boolean;
};

export async function getAdminPackages(): Promise<AdminPackageRow[]> {
  const rows = await prisma.salePackage.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    take: 500,
    select: {
      id: true,
      name: true,
      showOnWebsite: true,
      isActive: true,
      items: { select: { quantity: true, unitPrice: true } },
    },
  });

  return rows.map((r) => {
    let total = new Prisma.Decimal(0);
    for (const i of r.items) {
      total = total.plus(i.unitPrice.mul(i.quantity));
    }
    return {
      id: r.id,
      name: r.name,
      itemCount: r.items.length,
      total: Number(total),
      showOnWebsite: r.showOnWebsite,
      isActive: r.isActive,
    };
  });
}

export type AdminPackageLine = {
  id: string;
  variantId: string;
  name: string;
  sku: string;
  quantity: number;
  // প্যাকেজে সেভ করা দাম
  unitPrice: number;
  lineTotal: number;
  // এখনকার সাধারণ (খুচরা) দাম
  currentPrice: number;
  stock: number;
  // পণ্যটা এখন চালু আছে কি না
  productActive: boolean;
};

export type AdminPackageDetail = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  coverImage: string | null;
  showOnWebsite: boolean;
  isActive: boolean;
  minPercent: number;
  total: number;
  lines: AdminPackageLine[];
};

// একটা প্যাকেজের পুরো তথ্য (এডিট পেজের জন্য)
export async function getAdminPackage(
  id: string
): Promise<AdminPackageDetail | null> {
  const p = await prisma.salePackage.findUnique({
    where: { id },
    include: {
      items: {
        orderBy: { sortOrder: "asc" },
        include: {
          variant: {
            include: {
              product: {
                select: { name: true, memoName: true, isActive: true },
              },
            },
          },
        },
      },
    },
  });
  if (!p) return null;

  let total = new Prisma.Decimal(0);
  const lines: AdminPackageLine[] = p.items.map((i) => {
    const lineTotal = i.unitPrice.mul(i.quantity);
    total = total.plus(lineTotal);
    const label = variantLabel(i.variant);
    const baseName = i.variant.product.memoName || i.variant.product.name;
    return {
      id: i.id,
      variantId: i.variantId,
      name: label ? `${baseName} (${label})` : baseName,
      sku: i.variant.sku,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      lineTotal: Number(lineTotal),
      currentPrice: Number(i.variant.price),
      stock: i.variant.stock,
      productActive: i.variant.product.isActive,
    };
  });

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    coverImage: p.coverImage,
    showOnWebsite: p.showOnWebsite,
    isActive: p.isActive,
    minPercent: p.minPercent,
    total: Number(total),
    lines,
  };
}