"use client";
/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import {
  comboPricing,
  removeCombo,
  setComboLineQty,
  type CartCombo,
} from "@/lib/combo-store";
import { formatPrice } from "@/lib/format";
import { imageUrl, isAllowedImageUrl } from "@/lib/images";

// কার্টে একটা কম্বো এক গ্রুপ হিসেবে দেখায়। compact = ড্রয়ারের ছোট রূপ
export default function ComboCartGroup({
  combo,
  compact = false,
  onNavigate,
}: {
  combo: CartCombo;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const pricing = comboPricing(combo);
  const cover =
    combo.image && isAllowedImageUrl(combo.image) ? combo.image : null;
  const pieces = combo.lines.reduce((s, l) => s + l.quantity, 0);

  return (
    <li className={compact ? "py-4" : "p-4"}>
      <div className="flex gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-white">
          {cover ? (
            <img
              src={imageUrl(cover, 128)}
              alt=""
              width={64}
              height={64}
              loading="lazy"
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-xl font-bold text-gray-300">{combo.name[0]}</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wide text-brand-blue">
            Combo package
          </p>
          <Link
            href={`/combos/${combo.slug}`}
            onClick={onNavigate}
            className="line-clamp-2 font-semibold text-brand-teal hover:text-brand-blue"
          >
            {combo.name}
          </Link>
          <p className="text-xs text-gray-600">
            {combo.lines.length} products · {pieces} pieces
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-bold text-brand-teal">{formatPrice(pricing.total)}</p>
          <button
            type="button"
            onClick={() => removeCombo(combo.packageId)}
            className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-gray-600 underline hover:text-red-700"
          >
            Remove combo
          </button>
        </div>
      </div>

      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-semibold text-brand-blue">
          View items
        </summary>
        <ul className="mt-2 divide-y divide-gray-100">
          {combo.lines.map((l, i) => (
            <li key={l.variantId} className="flex items-center gap-2 py-2 text-sm">
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 text-brand-teal">{l.name}</span>
                <span className="text-xs text-gray-600">
                  {formatPrice(pricing.unitPrices[i])} each
                  {l.extra ? " · added (regular price)" : ""}
                </span>
              </span>
              <input
                type="text"
                inputMode="numeric"
                aria-label={`Quantity of ${l.name}`}
                defaultValue={l.quantity}
                key={`${l.variantId}-${l.quantity}`}
                onBlur={(e) => {
                  const n = Math.floor(Number(e.target.value));
                  if (Number.isFinite(n) && n !== l.quantity) {
                    setComboLineQty(combo.packageId, l.variantId, n);
                  } else {
                    e.target.value = String(l.quantity);
                  }
                }}
                className="h-10 w-14 rounded-md border-2 border-gray-300 text-center"
              />
              <span className="w-20 text-right font-semibold text-brand-teal">
                {formatPrice(pricing.lineTotals[i])}
              </span>
              <button
                type="button"
                aria-label={`Remove ${l.name}`}
                onClick={() => setComboLineQty(combo.packageId, l.variantId, 0)}
                className="h-10 w-8 text-red-600"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}