import { unitPriceFor, type WholesaleData } from "@/lib/wholesale";

export type ComboPriceLine = {
  quantity: number;
  // প্যাকেজে সেভ করা দাম
  packagePrice: number;
  // এখনকার সাধারণ (খুচরা) দাম
  price: number;
  wholesale: WholesaleData;
  // true হলে এটা প্যাকেজের বাইরে থেকে যোগ করা পণ্য: সব সময় সাধারণ দামে, ৬০% হিসাবে ধরা হয় না
  isExtra?: boolean;
};

export type ComboPricing = {
  // true হলে প্যাকেজের নিজের পণ্যে প্যাকেজ দাম চলবে
  packageApplies: boolean;
  unitPrices: number[];
  lineTotals: number[];
  total: number;
  // প্যাকেজের নিজের পণ্যগুলোর প্যাকেজ-দামে মোট (বাইরের পণ্য ধরা হয় না)
  packageItemsValue: number;
  // প্যাকেজ দাম ধরে রাখতে প্যাকেজের নিজের পণ্যের এই টাকা রাখতে হবে
  minRequired: number;
};

const cents = (n: number) => Math.round(n * 100);
const round2 = (n: number) => Math.round(n * 100) / 100;

// origTotal = মূল প্যাকেজের মোট (সেভ করা পরিমাণ × সেভ করা দাম, চালু পণ্য ধরে)
export function priceCombo(
  lines: ComboPriceLine[],
  origTotal: number,
  minPercent: number
): ComboPricing {
  let valueCents = 0;
  for (const l of lines) {
    if (!l.isExtra && l.quantity > 0) {
      valueCents += l.quantity * cents(l.packagePrice);
    }
  }

  // পূর্ণসংখ্যার (পয়সার) হিসাবে তুলনা, দশমিকের ভুল এড়াতে
  const packageApplies = valueCents * 100 >= minPercent * cents(origTotal);

  const unitPrices = lines.map((l) => {
    if (l.quantity <= 0) return 0;
    if (l.isExtra) return unitPriceFor(l.price, l.wholesale, l.quantity);
    return packageApplies
      ? l.packagePrice
      : unitPriceFor(l.price, l.wholesale, l.quantity);
  });
  const lineTotals = lines.map((l, i) =>
    round2(unitPrices[i] * Math.max(0, l.quantity))
  );

  return {
    packageApplies,
    unitPrices,
    lineTotals,
    total: round2(lineTotals.reduce((s, n) => s + n, 0)),
    packageItemsValue: round2(valueCents / 100),
    minRequired: round2((origTotal * minPercent) / 100),
  };
}