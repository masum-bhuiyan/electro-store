import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type HistoryLine = {
  name: string;
  quantity: number;
  returned: number;
  listPrice: number;
  unitPrice: number;
};

export type HistoryBill = {
  id: string;
  type: "SHOP" | "ONLINE";
  number: string;
  date: string;
  total: number;
  discount: number;
  paid: number | null;
  lines: HistoryLine[];
};

export type CustomerHistory = {
  billCount: number;
  totalBought: number;
  totalDiscount: number;
  due: number;
  bills: HistoryBill[];
};

const ZERO = new Prisma.Decimal(0);

// তালিকার দামের চেয়ে কমে দিলে সেটাই ছাড়
function lineDiscount(
  list: Prisma.Decimal,
  unit: Prisma.Decimal,
  quantity: number
) {
  return list.gt(unit) ? list.minus(unit).times(quantity) : ZERO;
}

export async function getCustomerHistory(
  customerId: string
): Promise<CustomerHistory | null> {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { openingBalance: true },
  });
  if (!customer) return null;

  const [sales, orders, payments, returns] = await Promise.all([
    prisma.sale.findMany({
      where: { customerId, status: "CONFIRMED" },
      orderBy: { createdAt: "desc" },
      include: { items: { include: { returnItems: true } }, returns: true },
    }),
    prisma.order.findMany({
      where: { customerId, status: { not: "CANCELLED" } },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { items: true },
    }),
    prisma.customerPayment.aggregate({
      where: { customerId },
      _sum: { amount: true },
    }),
    prisma.saleReturn.aggregate({
      where: { customerId },
      _sum: { creditAmount: true },
    }),
  ]);

  let totalBought = ZERO;
  let totalDiscount = ZERO;
  let due = customer.openingBalance;

  const shopBills: HistoryBill[] = sales.map((sale) => {
    const discount = sale.items.reduce(
      (sum, i) => sum.plus(lineDiscount(i.listPrice, i.unitPrice, i.quantity)),
      sale.extraDiscount
    );
    const returnedTotal = sale.returns.reduce(
      (sum, r) => sum.plus(r.total),
      ZERO
    );

    totalBought = totalBought.plus(sale.subtotal).minus(returnedTotal);
    totalDiscount = totalDiscount.plus(discount);
    due = due.plus(sale.subtotal).minus(sale.paid);

    return {
      id: sale.id,
      type: "SHOP",
      number: sale.saleNumber,
      date: sale.createdAt.toISOString(),
      total: Number(sale.subtotal),
      discount: Number(discount),
      paid: Number(sale.paid),
      lines: sale.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        returned: i.returnItems.reduce((n, r) => n + r.quantity, 0),
        listPrice: Number(i.listPrice),
        unitPrice: Number(i.unitPrice),
      })),
    };
  });

  const onlineBills: HistoryBill[] = orders.map((order) => ({
    id: order.id,
    type: "ONLINE",
    number: order.orderNumber,
    date: order.createdAt.toISOString(),
    total: Number(order.subtotal),
    discount: Number(
      order.items.reduce(
        (sum, i) =>
          sum.plus(
            lineDiscount(i.listPrice ?? i.unitPrice, i.unitPrice, i.quantity)
          ),
        ZERO
      )
    ),
    paid: null,
    lines: order.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      returned: 0,
      listPrice: Number(i.listPrice ?? i.unitPrice),
      unitPrice: Number(i.unitPrice),
    })),
  }));

  due = due
    .minus(payments._sum.amount ?? ZERO)
    .minus(returns._sum.creditAmount ?? ZERO);

  return {
    billCount: sales.length,
    totalBought: Number(totalBought),
    totalDiscount: Number(totalDiscount),
    due: Number(due),
    bills: [...shopBills.slice(0, 100), ...onlineBills].sort((a, b) =>
      b.date.localeCompare(a.date)
    ),
  };
}