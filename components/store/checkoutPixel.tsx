"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { itemUnitPrice, useCart, useHydrated } from "@/lib/cart-store";
import { useCombos } from "@/lib/combo-store";
import { trackEvent } from "@/lib/pixel";

export default function CheckoutPixel() {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const { items, subtotal } = useCart();
  const combos = useCombos();
  const sent = useRef(false);

  useEffect(() => {
    if (pathname !== "/checkout") {
      sent.current = false;
      return;
    }
    if (!hydrated || sent.current) return;

    const list = [
      ...items.map((i) => ({
        id: i.variantId,
        name: i.name,
        price: itemUnitPrice(i),
        quantity: i.quantity,
      })),
      ...combos.items.flatMap((c) =>
        c.lines.map((l) => ({
          id: l.variantId,
          name: l.name,
          price: l.packagePrice,
          quantity: l.quantity,
        }))
      ),
    ];
    if (list.length === 0) return;

    sent.current = true;
    trackEvent("checkout", list, subtotal + combos.subtotal);
  }, [pathname, hydrated, items, subtotal, combos.items, combos.subtotal]);

  return null;
}