import { prisma } from "@/lib/prisma";

export type ReturnRow = {
  id: string;
  title: string;
  detail: string;
  amount: number;
  href: string;
};

function dateText(date: Date) {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
}

function has(term: string) {
  return { contains: term, mode: "insensitive" as const };
}

// ফেরত নেওয়ার জন্য বিক্রয়ের বিল খোঁজা
export async function findSaleBills(term: string): Promise<ReturnRow[]> {
  const rows = await prisma.sale.findMany({
    where: {
      status: "CONFIRMED",
      ...(term && {
        OR: [
          { saleNumber: has(term) },
          { customerName: has(term) },
          { customerPhone: has(term) },
          { customer: { is: { name: has(term) } } },
          { customer: { is: { phone: has(term) } } },
          { items: { some: { name: has(term) } } },
        ],
      }),
    },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { customer: true },
  });

  return rows.map((s) => ({
    id: s.id,
    title: s.saleNumber,
    detail: `${dateText(s.createdAt)} · ${s.customer?.name ?? s.customerName ?? "Walk-in ক্রেতা"}`,
    amount: Number(s.subtotal),
    href: `/admin/sales/${s.id}`,
  }));
}

// ফেরত দেওয়ার জন্য ক্রয়ের বিল খোঁজা
export async function findPurchaseBills(term: string): Promise<ReturnRow[]> {
  const rows = await prisma.purchase.findMany({
    where: term
      ? {
          OR: [
            { purchaseNumber: has(term) },
            { billNo: has(term) },
            { supplier: { is: { name: has(term) } } },
            { supplier: { is: { phone: has(term) } } },
            { items: { some: { name: has(term) } } },
          ],
        }
      : {},
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { supplier: true },
  });

  return rows.map((p) => ({
    id: p.id,
    title: p.purchaseNumber,
    detail: `${dateText(p.createdAt)} · ${p.supplier.name}${p.billNo ? ` · বিল ${p.billNo}` : ""}`,
    amount: Number(p.total),
    href: `/admin/purchases/${p.id}`,
  }));
}