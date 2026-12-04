import { formatPrice } from "@/lib/format";

export type WholesaleTier = { qty: number; price: number };

export default function WholesaleBoxes({
  tiers,
  quantity,
  stock,
  onPick,
}: {
  tiers: WholesaleTier[];
  quantity: number;
  stock: number;
  onPick: (qty: number) => void;
}) {
  if (tiers.length === 0) return null;

  // এখনকার পরিমাণে কোন ধাপ চালু
  const activeQty = Math.max(
    0,
    ...tiers.filter((t) => quantity >= t.qty).map((t) => t.qty)
  );

  return (
    <div className="grid grid-cols-2 gap-3">
      {tiers.map((tier) => {
        const active = tier.qty === activeQty;
        return (
          <button
            key={tier.qty}
            type="button"
            onClick={() => onPick(tier.qty)}
            disabled={stock < tier.qty}
            aria-pressed={active}
            className={[
              "rounded-xl border-2 p-3 text-center transition disabled:cursor-not-allowed disabled:opacity-50",
              active
                ? "border-brand-orange bg-white shadow-md"
                : "border-brand-blue/30 bg-brand-mist hover:border-brand-blue",
            ].join(" ")}
          >
            <span className="block text-sm font-semibold text-brand-blue">
              Buy {tier.qty}+ pcs
            </span>
            <span className="mt-1 block font-heading text-2xl font-bold text-brand-teal">
              {formatPrice(tier.price)}
            </span>
            <span className="block text-xs text-gray-600">per piece</span>
            <span className="mt-2 block border-t border-gray-200 pt-1 text-xs font-semibold text-brand-teal">
              {tier.qty} pcs = {formatPrice(tier.qty * tier.price)}
            </span>
          </button>
        );
      })}
    </div>
  );
}