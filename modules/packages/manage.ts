import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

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