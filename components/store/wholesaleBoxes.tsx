import { formatPrice } from "@/lib/format";

export type WholesaleTier = { qty: number; price: number };

export default function WholesaleBoxes({ tiers }: { tiers: WholesaleTier[] }) {
  if (tiers.length === 0) return null;

  return (
    <div className="grid grid-cols-2 gap-3">
      {tiers.map((tier) => (
        <div
          key={tier.qty}
          className="rounded-xl border-2 border-brand-blue/30 bg-brand-mist p-3 text-center"
        >
          <p className="text-sm font-semibold text-brand-blue">
            Buy {tier.qty}+ pcs
          </p>
          <p className="mt-1 font-heading text-2xl font-bold text-brand-teal">
            {formatPrice(tier.price)}
          </p>
          <p className="text-xs text-gray-600">per piece</p>
        </div>
      ))}
    </div>
  );
}