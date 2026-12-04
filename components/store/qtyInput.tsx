"use client";

import { useState } from "react";
import { setQuantity } from "@/lib/cart-store";

export default function QtyInput({
  variantId,
  quantity,
}: {
  variantId: string;
  quantity: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label="Quantity"
      maxLength={6}
      value={draft ?? String(quantity)}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "");
        setDraft(digits);
        if (Number(digits) > 0) setQuantity(variantId, Number(digits));
      }}
      onBlur={() => setDraft(null)}
      className="h-11 w-16 text-center text-base font-bold text-brand-teal"
    />
  );
}