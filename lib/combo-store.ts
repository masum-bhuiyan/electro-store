"use client";

import { useSyncExternalStore } from "react";
import { priceCombo, type ComboPricing } from "@/lib/combo";
import type { WholesaleData } from "@/lib/wholesale";
import { trackEvent } from "@/lib/pixel";

export type CartComboLine = {
  variantId: string;
  slug: string;
  name: string;
  variantLabel: string;
  image?: string;
  quantity: number;
  // প্যাকেজে সেভ করা দাম
  packagePrice: number;
  // সাধারণ দাম ও পাইকারি ধাপ (প্যাকেজ দাম বাতিল হলে লাগে)
  price: number;
  wholesale: WholesaleData;
  // প্যাকেজের বাইরে থেকে যোগ করা পণ্য (সাধারণ দামে)
  extra?: boolean;
};

export type CartCombo = {
  packageId: string;
  slug: string;
  name: string;
  image?: string;
  // মূল প্যাকেজের মোট ও ন্যূনতম শতাংশ (দেখানোর জন্য, আসল হিসাব সার্ভারে)
  origTotal: number;
  minPercent: number;
  lines: CartComboLine[];
};

const STORAGE_KEY = "electro-combos-v1";
export const MAX_COMBO_QTY = 100000;

const EMPTY: CartCombo[] = [];
let combos: CartCombo[] = EMPTY;
let loaded = false;
let listeningStorage = false;
const listeners = new Set<() => void>();

const isNum = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x);

function isValidLine(x: unknown): x is CartComboLine {
  if (typeof x !== "object" || x === null) return false;
  const l = x as Record<string, unknown>;
  return (
    typeof l.variantId === "string" &&
    typeof l.slug === "string" &&
    typeof l.name === "string" &&
    typeof l.variantLabel === "string" &&
    (l.image === undefined || typeof l.image === "string") &&
    isNum(l.quantity) &&
    l.quantity > 0 &&
    isNum(l.packagePrice) &&
    isNum(l.price) &&
    typeof l.wholesale === "object" &&
    l.wholesale !== null &&
    (l.extra === undefined || typeof l.extra === "boolean")
  );
}

function isValidCombo(x: unknown): x is CartCombo {
  if (typeof x !== "object" || x === null) return false;
  const c = x as Record<string, unknown>;
  return (
    typeof c.packageId === "string" &&
    typeof c.slug === "string" &&
    typeof c.name === "string" &&
    (c.image === undefined || typeof c.image === "string") &&
    isNum(c.origTotal) &&
    isNum(c.minPercent) &&
    Array.isArray(c.lines) &&
    c.lines.length > 0 &&
    c.lines.every(isValidLine)
  );
}

function readFromStorage(): CartCombo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    const list = parsed.filter(isValidCombo);
    return list.length > 0 ? list : EMPTY;
  } catch {
    return EMPTY;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function setCombos(next: CartCombo[]) {
  combos = next.length > 0 ? next : EMPTY;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(combos));
  } catch {
    // সেভ না হলেও এই পেজে চলবে
  }
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!listeningStorage) {
    listeningStorage = true;
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY || e.key === null) {
        combos = readFromStorage();
        emit();
      }
    });
  }
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): CartCombo[] {
  if (!loaded) {
    loaded = true;
    combos = readFromStorage();
  }
  return combos;
}

function getServerSnapshot(): CartCombo[] {
  return EMPTY;
}

function clampQty(q: number): number {
  return Math.max(0, Math.min(Math.floor(q), MAX_COMBO_QTY));
}

// একই প্যাকেজ আবার যোগ করলে আগেরটা নতুনটা দিয়ে বদলে যায়
export function addComboToCart(combo: CartCombo) {
  const lines = combo.lines
    .map((l) => ({ ...l, quantity: clampQty(l.quantity) }))
    .filter((l) => l.quantity > 0);
  if (lines.length === 0) return;
  const rest = getSnapshot().filter((c) => c.packageId !== combo.packageId);
  setCombos([...rest, { ...combo, lines }]);
    const total = comboPricing({ ...combo, lines }).total;
  trackEvent(
    "cart",
    lines.map((l) => ({
      id: l.variantId,
      name: l.name,
      price: l.packagePrice,
      quantity: l.quantity,
    })),
    total
  );
}

export function removeCombo(packageId: string) {
  setCombos(getSnapshot().filter((c) => c.packageId !== packageId));
}

export function setComboLineQty(
  packageId: string,
  variantId: string,
  quantity: number
) {
  const q = clampQty(quantity);
  const next = getSnapshot()
    .map((c) => {
      if (c.packageId !== packageId) return c;
      const lines =
        q <= 0
          ? c.lines.filter((l) => l.variantId !== variantId)
          : c.lines.map((l) =>
              l.variantId === variantId ? { ...l, quantity: q } : l
            );
      return { ...c, lines };
    })
    .filter((c) => c.lines.length > 0);
  setCombos(next);
}

export function clearCombos() {
  setCombos([]);
}

// একটা কম্বোর এখনকার দাম (ব্রাউজারে দেখানোর জন্য)
export function comboPricing(c: CartCombo): ComboPricing {
  return priceCombo(
    c.lines.map((l) => ({
      quantity: l.quantity,
      packagePrice: l.packagePrice,
      price: l.price,
      wholesale: l.wholesale,
      isExtra: l.extra === true,
    })),
    c.origTotal,
    c.minPercent
  );
}

export function useCombos() {
  const items = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const count = items.reduce(
    (sum, c) => sum + c.lines.reduce((s, l) => s + l.quantity, 0),
    0
  );
  const subtotal = items.reduce((sum, c) => sum + comboPricing(c).total, 0);
  return { items, count, subtotal };
}