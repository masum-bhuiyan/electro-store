import { Prisma } from "@/generated/prisma/client";
import { priceCombo } from "@/lib/combo";
import { prisma } from "@/lib/prisma";
import { variantLabel } from "@/lib/variant-label";
import { toWholesale, type WholesaleData } from "@/lib/wholesale";
import type { ComboInput } from "@/modules/orders/validation";

// prisma নিজে বা transaction-এর ভেতরের client, দুটোই চলবে
type Db = Pick<Prisma.TransactionClient, "salePackage" | "productVariant">;

const GONE_MESSAGE =
  "কার্টের একটি কম্বো বা তার পণ্য আর পাওয়া যায় না। কার্ট দেখে আবার চেষ্টা করুন।";

async function loadContext(db: Db, combos: ComboInput[]) {
  const packages = await db.salePackage.findMany({
    where: {
      id: { in: combos.map((c) => c.packageId) },
      isActive: true,
      showOnWebsite: true,
    },
    select: {
      id: true,
      name: true,
      minPercent: true,
      items: {
        select: {
          variantId: true,
          quantity: true,
          unitPrice: true,
          variant: { select: { product: { select: { isActive: true } } } },
        },
      },
    },
  });

  const variantIds = [
    ...new Set(combos.flatMap((c) => c.lines.map((l) => l.variantId))),
  ];
  const variants = await db.productVariant.findMany({
    where: { id: { in: variantIds }, product: { isActive: true } },
    include: { product: { select: { name: true } } },
  });

  return {
    pkgById: new Map(packages.map((p) => [p.id, p])),
    vById: new Map(variants.map((v) => [v.id, v])),
  };
}

type Pkg = Awaited<ReturnType<typeof loadContext>>["pkgById"] extends Map<
  string,
  infer P
>
  ? P
  : never;

// প্যাকেজের চালু পণ্য ও মূল মোট (সেভ করা পরিমাণ × সেভ করা দাম)
function packageBase(pkg: Pkg) {
  const inPkg = new Map<string, { unitPrice: Prisma.Decimal }>();
  let orig = new Prisma.Decimal(0);
  for (const it of pkg.items) {
    if (!it.variant.product.isActive) continue;
    inPkg.set(it.variantId, { unitPrice: it.unitPrice });
    orig = orig.plus(it.unitPrice.mul(it.quantity));
  }
  return { inPkg, orig };
}

export type PricedComboLine = {
  variantId: string;
  name: string;
  unitPrice: Prisma.Decimal;
  listPrice: Prisma.Decimal;
  unitCost: Prisma.Decimal | null;
  quantity: number;
};

export type ComboPricingResult =
  | { ok: true; lines: PricedComboLine[]; packageNames: string[] }
  | { ok: false; code: "UNAVAILABLE"; message: string };

// অর্ডারের সময়: দাম সবসময় ডাটাবেসের প্যাকেজ ও পণ্য থেকে, ব্রাউজারের দাম ধরা হয় না
export async function priceCombos(
  db: Db,
  combos: ComboInput[]
): Promise<ComboPricingResult> {
  if (combos.length === 0) return { ok: true, lines: [], packageNames: [] };

  const { pkgById, vById } = await loadContext(db, combos);
  const lines: PricedComboLine[] = [];
  const packageNames: string[] = [];
  const fail = (): ComboPricingResult => ({
    ok: false,
    code: "UNAVAILABLE",
    message: GONE_MESSAGE,
  });

  for (const combo of combos) {
    const pkg = pkgById.get(combo.packageId);
    if (!pkg) return fail();

    const { inPkg, orig } = packageBase(pkg);
    if (inPkg.size === 0) return fail();

    const picked: { variantId: string; quantity: number; v: NonNullable<ReturnType<typeof vById.get>> }[] = [];
    for (const l of combo.lines) {
      const v = vById.get(l.variantId);
      if (!v) return fail();
      picked.push({ variantId: l.variantId, quantity: l.quantity, v });
    }

    // প্যাকেজে যে পণ্য নেই, সেটা বাইরে থেকে যোগ করা: সাধারণ দামে, ৬০% হিসাবে ধরা হয় না
    const pricing = priceCombo(
      picked.map(({ variantId, quantity, v }) => {
        const p = inPkg.get(variantId);
        return {
          quantity,
          packagePrice: p ? Number(p.unitPrice) : Number(v.price),
          price: Number(v.price),
          wholesale: toWholesale(v),
          isExtra: !p,
        };
      }),
      Number(orig),
      pkg.minPercent
    );

    picked.forEach(({ variantId, quantity, v }, i) => {
      lines.push({
        variantId,
        name: `${v.product.name} (${variantLabel(v)})`,
        unitPrice: new Prisma.Decimal(pricing.unitPrices[i]),
        listPrice: v.price,
        unitCost: v.costPrice,
        quantity,
      });
    });
    packageNames.push(pkg.name);
  }

  return { ok: true, lines, packageNames };
}

export type ComboPreviewLine = {
  variantId: string;
  // প্যাকেজের সেভ করা দাম (বাইরের পণ্য হলে সাধারণ দামই)
  packagePrice: number;
  price: number;
  wholesale: WholesaleData;
  extra: boolean;
};

export type ComboPreview = {
  packageId: string;
  origTotal: number;
  minPercent: number;
  lines: ComboPreviewLine[];
  // আর কেনা যায় না এমন পণ্য
  missing: string[];
};

export type CombosPreview = {
  combos: ComboPreview[];
  // আর নেই বা বন্ধ হয়ে যাওয়া প্যাকেজের id
  goneIds: string[];
};

// চেকআউট পেজের জন্য: কার্টের কম্বোর আসল দাম। কার্ট ঠিক করতে এটা কাজে লাগবে
export async function previewCombos(
  combos: ComboInput[]
): Promise<CombosPreview> {
  if (combos.length === 0) return { combos: [], goneIds: [] };

  const { pkgById, vById } = await loadContext(prisma, combos);
  const out: ComboPreview[] = [];
  const goneIds: string[] = [];

  for (const combo of combos) {
    const pkg = pkgById.get(combo.packageId);
    if (!pkg) {
      goneIds.push(combo.packageId);
      continue;
    }
    const { inPkg, orig } = packageBase(pkg);
    if (inPkg.size === 0) {
      goneIds.push(combo.packageId);
      continue;
    }

    const lines: ComboPreviewLine[] = [];
    const missing: string[] = [];
    for (const l of combo.lines) {
      const v = vById.get(l.variantId);
      if (!v) {
        missing.push(l.variantId);
        continue;
      }
      const p = inPkg.get(l.variantId);
      lines.push({
        variantId: l.variantId,
        packagePrice: p ? Number(p.unitPrice) : Number(v.price),
        price: Number(v.price),
        wholesale: toWholesale(v),
        extra: !p,
      });
    }

    out.push({
      packageId: pkg.id,
      origTotal: Number(orig),
      minPercent: pkg.minPercent,
      lines,
      missing,
    });
  }

  return { combos: out, goneIds };
}