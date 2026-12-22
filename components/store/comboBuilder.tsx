"use client";
/* eslint-disable @next/next/no-img-element */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { searchComboProductsAction } from "@/app/(store)/combos/actions";
import { priceCombo } from "@/lib/combo";
import {
  addComboToCart,
  MAX_COMBO_QTY,
  type CartCombo,
} from "@/lib/combo-store";
import { formatPrice } from "@/lib/format";
import { imageUrl } from "@/lib/images";
import type { WholesaleData } from "@/lib/wholesale";
import type { ComboDetail } from "@/modules/packages/queries";
import type { ComboAddRow } from "@/modules/packages/search";

const stepBtn =
  "inline-flex h-11 w-11 items-center justify-center text-xl font-bold text-brand-teal hover:bg-brand-mist disabled:text-gray-400";

type Row = {
  variantId: string;
  productSlug: string;
  name: string;
  variantLabel: string;
  image: string | null;
  packagePrice: number;
  price: number;
  wholesale: WholesaleData;
  // প্যাকেজের বাইরে থেকে যোগ করা
  extra: boolean;
};

function parseQty(s: string | undefined): number {
  const n = Math.floor(Number(s));
  return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_COMBO_QTY) : 0;
}

function Thumb({ src, name, size }: { src: string | null; name: string; size: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-white"
    >
      {src ? (
        <img
          src={imageUrl(src, size * 2)}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          className="h-full w-full object-contain"
        />
      ) : (
        <span className="text-xl font-bold text-gray-300">{name[0]}</span>
      )}
    </div>
  );
}

export default function ComboBuilder({ pkg }: { pkg: ComboDetail }) {
  const router = useRouter();
  const searchId = useRef(0);

  const [qty, setQty] = useState<Record<string, string>>(() =>
    Object.fromEntries(pkg.lines.map((l) => [l.variantId, String(l.quantity)]))
  );
  const [removed, setRemoved] = useState<string[]>([]);
  const [extras, setExtras] = useState<ComboAddRow[]>([]);
  const [editing, setEditing] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ComboAddRow[]>([]);
  const [searching, setSearching] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  // প্যাকেজের নিজের পণ্য (বাদ না দেওয়াগুলো) + বাইরে থেকে যোগ করা পণ্য
  const rows: Row[] = [
    ...pkg.lines
      .filter((l) => !removed.includes(l.variantId))
      .map((l) => ({
        variantId: l.variantId,
        productSlug: l.productSlug,
        name: l.name,
        variantLabel: l.variantLabel,
        image: l.image,
        packagePrice: l.packagePrice,
        price: l.price,
        wholesale: l.wholesale,
        extra: false,
      })),
    ...extras.map((e) => ({
      variantId: e.variantId,
      productSlug: e.productSlug,
      name: e.name,
      variantLabel: e.variantLabel,
      image: e.image,
      packagePrice: e.price,
      price: e.price,
      wholesale: e.wholesale,
      extra: true,
    })),
  ];
  const removedLines = pkg.lines.filter((l) => removed.includes(l.variantId));

  const pricing = priceCombo(
    rows.map((r) => ({
      quantity: parseQty(qty[r.variantId]),
      packagePrice: r.packagePrice,
      price: r.price,
      wholesale: r.wholesale,
      isExtra: r.extra,
    })),
    pkg.total,
    pkg.minPercent
  );

  const chosenCount = rows.filter((r) => parseQty(qty[r.variantId]) > 0).length;
  const totalPieces = rows.reduce((s, r) => s + parseQty(qty[r.variantId]), 0);
  const isOriginal =
    removed.length === 0 &&
    extras.length === 0 &&
    pkg.lines.every((l) => parseQty(qty[l.variantId]) === l.quantity);

  // পণ্য খোঁজা (লেখা থামার ২৫০ms পর)
  useEffect(() => {
    const term = query.trim();
    const myId = ++searchId.current;
    if (!searchOpen || term.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const found = await searchComboProductsAction(term);
        if (myId === searchId.current) setResults(found);
      } catch {
        if (myId === searchId.current) setResults([]);
      } finally {
        if (myId === searchId.current) setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, searchOpen]);

  function touched() {
    setAdded(false);
    setNotice(null);
  }

  function setLineQty(variantId: string, value: string) {
    touched();
    setQty((prev) => ({ ...prev, [variantId]: value.replace(/\D/g, "").slice(0, 6) }));
  }

  function step(variantId: string, delta: number) {
    const next = Math.max(1, parseQty(qty[variantId]) + delta);
    setLineQty(variantId, String(Math.min(next, MAX_COMBO_QTY)));
  }

  function removeRow(r: Row) {
    touched();
    if (r.extra) {
      setExtras((prev) => prev.filter((e) => e.variantId !== r.variantId));
    } else {
      setRemoved((prev) => [...prev, r.variantId]);
    }
  }

  function addBack(variantId: string, quantity: number) {
    touched();
    setRemoved((prev) => prev.filter((id) => id !== variantId));
    setQty((prev) => ({ ...prev, [variantId]: String(quantity) }));
  }

  function addExtra(row: ComboAddRow) {
    touched();
    const inPkg = pkg.lines.find((l) => l.variantId === row.variantId);
    if (inPkg) {
      if (removed.includes(row.variantId)) {
        addBack(row.variantId, inPkg.quantity);
      } else {
        step(row.variantId, 1);
        setNotice(`"${row.name}" is already in this package. Quantity increased.`);
      }
    } else if (extras.some((e) => e.variantId === row.variantId)) {
      step(row.variantId, 1);
      setNotice(`"${row.name}" is already added. Quantity increased.`);
    } else {
      setExtras((prev) => [...prev, row]);
      setQty((prev) => ({ ...prev, [row.variantId]: "1" }));
    }
    setQuery("");
    setResults([]);
  }

  function reset() {
    touched();
    setRemoved([]);
    setExtras([]);
    setQty(Object.fromEntries(pkg.lines.map((l) => [l.variantId, String(l.quantity)])));
  }

  function toCart(): boolean {
    const lines = rows
      .map((r) => ({ r, q: parseQty(qty[r.variantId]) }))
      .filter((x) => x.q > 0)
      .map(({ r, q }) => ({
        variantId: r.variantId,
        slug: r.productSlug,
        name: r.name,
        variantLabel: r.variantLabel,
        ...(r.image ? { image: r.image } : {}),
        quantity: q,
        packagePrice: r.packagePrice,
        price: r.price,
        wholesale: r.wholesale,
        ...(r.extra ? { extra: true } : {}),
      }));
    if (lines.length === 0) return false;

    const combo: CartCombo = {
      packageId: pkg.id,
      slug: pkg.slug,
      name: pkg.name,
      ...(pkg.image ? { image: pkg.image } : {}),
      origTotal: pkg.total,
      minPercent: pkg.minPercent,
      lines,
    };
    addComboToCart(combo);
    return true;
  }

  const hasExtras = extras.length > 0;

  return (
    <div>
      {/* উপরে: একপাশে ছবি, অন্যপাশে নাম ও দাম (পণ্যের পেজের মতো) */}
      <div className="grid gap-8 md:grid-cols-2 md:gap-12">
        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-gray-200 bg-white">
          {pkg.image ? (
            <img
              src={imageUrl(pkg.image, 900)}
              alt={pkg.name}
              className="h-full w-full object-contain"
            />
          ) : (
            <span className="text-7xl font-bold text-gray-300">{pkg.name[0]}</span>
          )}
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand-blue">
            Combo Package
          </p>
          <h1 className="mt-1 font-heading text-2xl font-semibold leading-snug text-brand-teal md:text-3xl">
            {pkg.name}
          </h1>
          <p className="mt-1 text-sm text-gray-700">
            {chosenCount} products · {totalPieces} pieces
          </p>
          {pkg.description && (
            <p className="mt-3 whitespace-pre-line break-words text-sm text-gray-800">
              {pkg.description}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-baseline gap-x-3">
            <span className="text-3xl font-bold text-brand-teal">
              {formatPrice(pricing.total)}
            </span>
            {!isOriginal && (
              <span className="text-sm text-gray-500">
                Original package: {formatPrice(pkg.total)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={chosenCount === 0}
            onClick={() => {
              if (toCart()) router.push("/checkout");
            }}
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-brand-orange px-4 text-lg font-bold text-brand-teal disabled:bg-gray-300 disabled:text-gray-500"
          >
            Buy Now
          </button>
          <button
            type="button"
            disabled={chosenCount === 0}
            onClick={() => {
              if (toCart()) setAdded(true);
            }}
            className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-lg border-2 border-brand-blue bg-white px-4 font-bold text-brand-blue hover:bg-brand-mist disabled:border-gray-300 disabled:text-gray-400"
          >
            Add combo to cart
          </button>
          {added && (
            <p className="mt-3 text-center text-sm font-semibold text-green-700">
              Combo added to cart.
            </p>
          )}
        </div>
      </div>

      {/* নিচে: প্যাকেজে কী কী আছে (বিবরণের জায়গায় তালিকা) */}
      <section className="mt-10 rounded-2xl border border-gray-200 bg-white p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-xl font-semibold text-brand-teal">
            What&apos;s in this combo
          </h2>
          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              if (editing) setSearchOpen(false);
            }}
            className={
              editing
                ? "inline-flex min-h-11 items-center rounded-lg bg-brand-blue px-5 text-sm font-bold text-white"
                : "inline-flex min-h-11 items-center rounded-lg border-2 border-brand-blue bg-white px-5 text-sm font-bold text-brand-blue hover:bg-brand-mist"
            }
          >
            {editing ? "Done" : "✎ Edit combo"}
          </button>
        </div>

        <p className="mt-2 text-sm text-gray-700">
                  <div className="mt-3">
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setSearchOpen(true);
            }}
            className="inline-flex min-h-11 items-center rounded-lg border-2 border-brand-orange bg-white px-4 text-sm font-bold text-brand-teal hover:bg-yellow-50"
          >
            + Add product to package
          </button>
        </div>
          {editing
            ? "Change the quantity with − and +, remove items you don't need, or add other products. Combo prices stay for package items. Added products use regular price."
            : "Don't need everything? Press “Edit combo” to reduce or increase items, or to add other products."}
        </p>

        {notice && (
          <p className="mt-3 rounded-lg bg-yellow-50 p-3 text-sm font-semibold text-yellow-900">
            {notice}
          </p>
        )}

        {rows.length === 0 && (
          <p className="mt-4 text-sm text-gray-600">No products selected.</p>
        )}

        <ul className="mt-4 divide-y divide-gray-200">
          {rows.map((r, idx) => {
            const q = parseQty(qty[r.variantId]);
            return (
              <li key={r.variantId} className="flex gap-3 py-3">
                <Thumb src={r.image} name={r.name} size={64} />
                <div className="min-w-0 flex-1">
                  <a
                    href={`/products/${r.productSlug}`}
                    className="line-clamp-2 text-sm font-semibold text-brand-teal hover:text-brand-blue"
                  >
                    {r.name}
                  </a>
                  {r.variantLabel !== "" && (
                    <p className="text-xs text-gray-600">{r.variantLabel}</p>
                  )}
                  {r.extra && (
                    <p className="text-xs font-semibold text-brand-blue">
                      Added · regular price
                    </p>
                  )}

                  {editing ? (
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <div className="flex items-center overflow-hidden rounded-lg border-2 border-gray-300">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          disabled={q <= 1}
                          onClick={() => step(r.variantId, -1)}
                          className={stepBtn}
                        >
                          −
                        </button>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={qty[r.variantId] ?? ""}
                          aria-label="Quantity"
                          onChange={(e) => setLineQty(r.variantId, e.target.value)}
                          onBlur={() => {
                            if (parseQty(qty[r.variantId]) === 0) {
                              setLineQty(r.variantId, "1");
                            }
                          }}
                          className="h-11 w-14 border-x-2 border-gray-300 text-center text-base"
                        />
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => step(r.variantId, 1)}
                          className={stepBtn}
                        >
                          +
                        </button>
                      </div>
                      <span className="text-sm text-gray-600">
                        {formatPrice(pricing.unitPrices[idx])} each
                      </span>
                      <button
                        type="button"
                        onClick={() => removeRow(r)}
                        className="inline-flex min-h-11 items-center text-sm font-semibold text-gray-600 underline hover:text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-gray-700">
                      {q} × {formatPrice(pricing.unitPrices[idx])}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-sm font-bold text-brand-teal">
                  {formatPrice(pricing.lineTotals[idx])}
                </span>
              </li>
            );
          })}
        </ul>

        {editing && (
          <div className="mt-4 space-y-4">
            {removedLines.length > 0 && (
              <div className="rounded-xl bg-brand-mist p-4">
                <p className="text-sm font-semibold text-brand-teal">Removed items</p>
                <ul className="mt-2 space-y-1">
                  {removedLines.map((l) => (
                    <li
                      key={l.variantId}
                      className="flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="line-clamp-1 text-gray-700">{l.name}</span>
                      <button
                        type="button"
                        onClick={() => addBack(l.variantId, l.quantity)}
                        className="min-h-11 shrink-0 font-semibold text-brand-blue hover:underline"
                      >
                        Add back
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {!isOriginal && (
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-gray-600 underline"
                >
                  Reset to original package
                </button>
              )}
            </div>

            {searchOpen && (
              <div className="rounded-xl border border-gray-200 p-3">
                <input
                  type="text"
                  autoFocus
                  value={query}
                  maxLength={50}
                  placeholder="Search product name, brand or SKU"
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full rounded-lg border-2 border-gray-300 bg-white px-3 py-3 text-base text-brand-teal placeholder:text-gray-500 focus:border-brand-blue"
                />
                {searching && (
                  <p className="mt-2 text-sm text-gray-600">Searching…</p>
                )}
                {!searching && query.trim().length >= 2 && results.length === 0 && (
                  <p className="mt-2 text-sm text-gray-600">No products found.</p>
                )}
                {results.length > 0 && (
                  <ul className="mt-2 divide-y divide-gray-100">
                    {results.map((r) => (
                      <li key={r.variantId} className="flex items-center gap-3 py-2">
                        <Thumb src={r.image} name={r.name} size={48} />
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-semibold text-brand-teal">
                            {r.name}
                          </p>
                          {r.variantLabel !== "" && (
                            <p className="text-xs text-gray-600">{r.variantLabel}</p>
                          )}
                          <p className="text-sm font-bold text-brand-teal">
                            {formatPrice(r.price)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addExtra(r)}
                          className="inline-flex h-11 shrink-0 items-center rounded-lg border-2 border-brand-blue bg-white px-3 text-sm font-bold text-brand-blue hover:bg-brand-mist"
                        >
                          + Add
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}