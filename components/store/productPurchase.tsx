"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/icon";
import { buttonClass } from "@/components/ui/button";
import WholesaleBoxes from "@/components/store/wholesaleBoxes";
import { openCartDrawer } from "@/lib/cart-drawer";
import { formatPrice } from "@/lib/format";
import { addToCart, setQuantity, useCart } from "@/lib/cart-store";
import { en } from "@/lib/messages";
import { variantLabel } from "@/lib/variant-label";
import { whatsappLink } from "@/lib/whatsapp";
import { getTiers, unitPriceFor } from "@/lib/wholesale";
import type { ProductVariantItem } from "@/modules/products/queries";

const stepClass =
  "h-11 w-11 border-2 border-gray-300 text-xl font-bold text-brand-teal disabled:text-gray-300";

export default function ProductPurchase({
  productName,
  slug,
  variants,
  image,
}: {
  productName: string;
  slug: string;
  variants: ProductVariantItem[];
  image?: string | null;
}) {
  const router = useRouter();
  const buyRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);

  // শুরুতে প্রথম যে ভ্যারিয়ান্টের স্টক আছে সেটা বাছাই থাকবে
  const [selectedId, setSelectedId] = useState(
    (variants.find((v) => v.stock > 0) ?? variants[0]).id
  );
  const [qtyText, setQtyText] = useState("1");
  // ক্রেতা নিজে পরিমাণ বদলেছেন কিনা
  const [touched, setTouched] = useState(false);

  const selected = variants.find((v) => v.id === selectedId) ?? variants[0];

  const { items } = useCart();
  const inCart = items.find((i) => i.variantId === selected.id)?.quantity ?? 0;
  const outOfStock = selected.stock <= 0;
  const canAdd = !outOfStock && inCart < selected.stock;

  const qty = Math.max(
    1,
    Math.min(Number(qtyText) || 1, Math.max(1, selected.stock))
  );
  const unitPrice = unitPriceFor(selected.price, selected, qty);
  const total = unitPrice * qty;

  const discount =
    selected.comparePrice && selected.comparePrice > selected.price
      ? Math.round(
          ((selected.comparePrice - selected.price) / selected.comparePrice) * 100
        )
      : 0;

  // প্রধান বাটন-গুচ্ছ পর্দার বাইরে গেলে নিচের বার দেখাই
  useEffect(() => {
    const el = buyRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowBar(!entry.isIntersecting),
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function changeQty(next: number) {
    setTouched(true);
    setQtyText(
      String(Math.max(1, Math.min(next, Math.max(1, selected.stock))))
    );
  }

  function selectVariant(id: string) {
    setSelectedId(id);
    setQtyText("1");
    setTouched(false);
  }

  function addSelected() {
    addToCart(
      {
        variantId: selected.id,
        slug,
        name: productName,
        variantLabel: variantLabel(selected),
        price: selected.price,
        stock: selected.stock,
        wholesale: {
          wholesaleQty1: selected.wholesaleQty1,
          wholesalePrice1: selected.wholesalePrice1,
          wholesaleQty2: selected.wholesaleQty2,
          wholesalePrice2: selected.wholesalePrice2,
        },
        ...(image ? { image } : {}),
      },
      qty
    );
  }

  function handleBuyNow() {
    // কার্টে থাকলে আবার যোগ করি না; নিজে পরিমাণ বদলালে সেটাই বসাই
    if (inCart === 0) addSelected();
    else if (touched) setQuantity(selected.id, qty);
    router.push("/checkout");
  }

  function handleAddToCart() {
    addSelected();
    openCartDrawer();
  }

  function handleWhatsApp() {
    const message = en.product.whatsappMessage(
      productName,
      variantLabel(selected),
      qty > 1 ? `${formatPrice(unitPrice)} x ${qty}` : formatPrice(unitPrice),
      window.location.href
    );
    window.open(whatsappLink(message), "_blank", "noopener,noreferrer");
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="font-heading text-3xl font-bold text-brand-teal">
          {formatPrice(selected.price)}
        </span>
        {selected.comparePrice && (
          <span className="text-lg text-gray-500 line-through">
            {formatPrice(selected.comparePrice)}
          </span>
        )}
        {discount > 0 && (
          <span className="rounded bg-brand-orange px-2 py-0.5 text-sm font-bold text-brand-teal">
            {en.product.off(discount)}
          </span>
        )}
      </div>

      {variants.length > 1 && (
        <>
          <p className="mt-6 text-sm font-semibold text-brand-teal">
            {en.product.chooseOption}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {variants.map((v) => {
              const isSelected = v.id === selectedId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => selectVariant(v.id)}
                  aria-pressed={isSelected}
                  className={[
                    "min-h-11 rounded-lg border-2 px-4 text-sm transition",
                    isSelected
                      ? "border-brand-blue bg-brand-mist font-bold text-brand-blue"
                      : "border-gray-300 hover:border-brand-blue",
                    v.stock <= 0 ? "opacity-50" : "",
                  ].join(" ")}
                >
                  {variantLabel(v)}
                </button>
              );
            })}
          </div>
        </>
      )}

      <p className="mt-4 text-sm font-semibold">
        {outOfStock ? (
          <span className="text-red-700">{en.product.outOfStock}</span>
        ) : (
          <span className="text-green-700">{en.product.inStock}</span>
        )}
      </p>

      <div className="mt-4 md:max-w-md">
        <WholesaleBoxes
          tiers={getTiers(selected.price, selected)}
          quantity={qty}
          stock={selected.stock}
          onPick={changeQty}
        />
      </div>

      {!outOfStock && (
        <div className="mt-4 flex flex-wrap items-center gap-4 md:max-w-md">
          <div className="flex">
            <button
              type="button"
              onClick={() => changeQty(qty - 1)}
              disabled={qty <= 1}
              aria-label="Decrease quantity"
              className={`${stepClass} rounded-l-lg`}
            >
              −
            </button>
            <input
              type="text"
              inputMode="numeric"
              value={qtyText}
              maxLength={6}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "");
                setTouched(true);
                setQtyText(
                  digits && Number(digits) > selected.stock
                    ? String(selected.stock)
                    : digits
                );
              }}
              onBlur={() => setQtyText(String(qty))}
              aria-label="Quantity"
              className="h-11 w-20 border-y-2 border-gray-300 text-center text-base font-bold text-brand-teal"
            />
            <button
              type="button"
              onClick={() => changeQty(qty + 1)}
              disabled={qty >= selected.stock}
              aria-label="Increase quantity"
              className={`${stepClass} rounded-r-lg`}
            >
              +
            </button>
          </div>
          <div>
            <p className="font-heading text-2xl font-bold text-brand-teal">
              {formatPrice(total)}
            </p>
            <p className="text-xs text-gray-600">
              {qty} × {formatPrice(unitPrice)}
            </p>
          </div>
        </div>
      )}

      <div ref={buyRef} className="mt-6 flex flex-col gap-3 md:max-w-md">
        <button
          type="button"
          onClick={handleBuyNow}
          disabled={outOfStock}
          className={`${buttonClass("primary", "lg")} w-full`}
        >
          {outOfStock ? en.product.outOfStock : en.product.buyNow}
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!canAdd}
            className={`${buttonClass("secondary", "lg")} w-full`}
          >
            {canAdd
              ? en.product.addToCart
              : outOfStock
                ? en.product.outOfStock
                : en.product.maxInCart}
          </button>
          <button
            type="button"
            onClick={handleWhatsApp}
            className={`${buttonClass("secondary", "lg")} w-full`}
          >
            <Icon name="chat" size={20} />
            {en.product.whatsapp}
          </button>
        </div>
      </div>

      {inCart > 0 && (
        <p className="mt-4 text-sm text-green-700">
          {en.product.inCart(inCart)} ·{" "}
          <Link href="/cart" className="font-semibold underline">
            {en.product.viewCart}
          </Link>
        </p>
      )}

      {/* শুধু মোবাইলে: প্রধান বাটন পর্দার বাইরে গেলে নিচ থেকে উঠে আসে */}
      <div
        inert={!showBar}
        className={[
          "fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(0,0,0,0.08)] transition-transform duration-200 md:hidden",
          showBar ? "translate-y-0" : "translate-y-full",
        ].join(" ")}
      >
        <div className="flex items-center gap-3">
          <span className="font-heading text-lg font-bold text-brand-teal">
            {formatPrice(total)}
          </span>
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={outOfStock}
            className={`${buttonClass("primary", "md")} min-w-0 flex-1`}
          >
            {outOfStock ? en.product.outOfStock : en.product.buyNow}
          </button>
          <button
            type="button"
            onClick={handleWhatsApp}
            aria-label={en.product.whatsapp}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-brand-blue text-brand-blue hover:bg-brand-mist"
          >
            <Icon name="chat" size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}