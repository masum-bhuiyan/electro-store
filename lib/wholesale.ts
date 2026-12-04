export type WholesaleData = {
  wholesaleQty1: number | null;
  wholesalePrice1: number | null;
  wholesaleQty2: number | null;
  wholesalePrice2: number | null;
};

function text(v: unknown): string {
  return typeof v === "string" || typeof v === "number" ? String(v).trim() : "";
}

// ফর্ম থেকে আসা ৪টা ঘর যাচাই
export function parseWholesale(
  price: number | null,
  raw: Record<string, unknown>
): { data: WholesaleData; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const data: WholesaleData = {
    wholesaleQty1: null,
    wholesalePrice1: null,
    wholesaleQty2: null,
    wholesalePrice2: null,
  };

  for (const n of [1, 2] as const) {
    const qtyKey = `wholesaleQty${n}` as const;
    const priceKey = `wholesalePrice${n}` as const;
    const q = text(raw[qtyKey]);
    const p = text(raw[priceKey]);
    if (!q && !p) continue;

    if (!/^\d{1,6}$/.test(q) || Number(q) < 2) {
      errors[qtyKey] = "২ বা তার বেশি পরিমাণ দিন";
    } else {
      data[qtyKey] = Number(q);
    }
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(p) || Number(p) <= 0) {
      errors[priceKey] = "সঠিক দাম দিন";
    } else {
      data[priceKey] = Number(p);
    }
  }

  const { wholesaleQty1: q1, wholesalePrice1: p1 } = data;
  const { wholesaleQty2: q2, wholesalePrice2: p2 } = data;

  if (p1 !== null && price !== null && p1 >= price) {
    errors.wholesalePrice1 = "সাধারণ দামের চেয়ে কম হতে হবে";
  }
  if ((q2 !== null || p2 !== null) && (q1 === null || p1 === null)) {
    errors.wholesaleQty2 = "আগে প্রথম ধাপ পূরণ করুন";
  }
  if (q1 !== null && q2 !== null && q2 <= q1) {
    errors.wholesaleQty2 = "প্রথম পরিমাণের চেয়ে বেশি হতে হবে";
  }
  if (p1 !== null && p2 !== null && p2 >= p1) {
    errors.wholesalePrice2 = "প্রথম ধাপের দামের চেয়ে কম হতে হবে";
  }

  return { data, errors };
}

// দেখানো ও হিসাবের জন্য ধাপ। সাধারণ দামের চেয়ে কম না হলে ধাপটা বাদ
export function getTiers(
  price: number,
  v: WholesaleData
): { qty: number; price: number }[] {
  return [
    { qty: v.wholesaleQty1, price: v.wholesalePrice1 },
    { qty: v.wholesaleQty2, price: v.wholesalePrice2 },
  ].filter(
    (t): t is { qty: number; price: number } =>
      t.qty !== null && t.price !== null && t.price < price
  );
}

// এই পরিমাণে প্রতিটার দাম
export function unitPriceFor(price: number, v: WholesaleData, qty: number) {
  return getTiers(price, v).reduce(
    (best, t) => (qty >= t.qty ? Math.min(best, t.price) : best),
    price
  );
}
type DbWholesale = {
  wholesaleQty1: number | null;
  wholesalePrice1: { toString(): string } | null;
  wholesaleQty2: number | null;
  wholesalePrice2: { toString(): string } | null;
};

// database-এর Decimal থেকে সাধারণ সংখ্যা
export function toWholesale(v: DbWholesale): WholesaleData {
  const num = (x: { toString(): string } | null) =>
    x === null ? null : Number(x.toString());
  return {
    wholesaleQty1: v.wholesaleQty1,
    wholesalePrice1: num(v.wholesalePrice1),
    wholesaleQty2: v.wholesaleQty2,
    wholesalePrice2: num(v.wholesalePrice2),
  };
}