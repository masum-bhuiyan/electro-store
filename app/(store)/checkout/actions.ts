"use server";

import { sendPurchaseEvent } from "@/modules/meta/capi";
import { createOrder } from "@/modules/orders/create-order";
import { previewCart, type CartPreview } from "@/modules/orders/preview-cart";
import {
  normalizeCombos,
  normalizeItems,
  validateCustomer,
  type FieldErrors,
} from "@/modules/orders/validation";
import {
  previewCombos,
  type CombosPreview,
} from "@/modules/packages/order";

export type PlaceOrderResult =
  | { ok: true; orderNumber: string; total: number }
  | {
      ok: false;
      code: "INVALID_INPUT";
      message: string;
      fieldErrors: FieldErrors;
    }
  | {
      ok: false;
      code:
        | "UNAVAILABLE"
        | "OUT_OF_STOCK"
        | "PRICE_CHANGED"
        | "RATE_LIMITED"
        | "SERVER_ERROR";
      message: string;
    };

// চেকআউট পেজ খুললে কার্টের আসল দাম ও স্টক জানার জন্য
export async function previewCartAction(
  rawItems: unknown
): Promise<CartPreview | null> {
  const items = normalizeItems(rawItems);
  if (!items) return null;
  return previewCart(items);
}

// কার্টের কম্বোগুলোর আসল দাম জানার জন্য
export async function previewCombosAction(
  rawCombos: unknown
): Promise<CombosPreview | null> {
  const combos = normalizeCombos(rawCombos);
  if (!combos) return null;
  return previewCombos(combos);
}

function invalid(message: string, fieldErrors: FieldErrors = {}): PlaceOrderResult {
  return { ok: false, code: "INVALID_INPUT", message, fieldErrors };
}

export async function placeOrderAction(payload: unknown): Promise<PlaceOrderResult> {
  const p = (
    typeof payload === "object" && payload !== null ? payload : {}
  ) as Record<string, unknown>;

  // সাধারণ পণ্য খালি হতে পারে, যদি কম্বো থাকে
  const rawItems = Array.isArray(p.items) ? p.items : [];
  const items = rawItems.length === 0 ? [] : normalizeItems(rawItems);
  const combos = normalizeCombos(p.combos);
  if (!items || !combos || items.length + combos.length === 0) {
    return invalid("কার্টে সমস্যা আছে। কার্ট পেজে ফিরে আবার চেষ্টা করুন।");
  }

  const customer = validateCustomer(p.customer);
  if (!customer.ok) {
    return invalid("ফর্মের লাল চিহ্নিত ঘরগুলো ঠিক করুন।", customer.errors);
  }

  const key = p.idempotencyKey;
  if (typeof key !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(key)) {
    return invalid("অনুরোধে সমস্যা হয়েছে। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।");
  }

  const expected = p.expectedSubtotal;
  if (typeof expected !== "number" || !Number.isFinite(expected)) {
    return invalid("অনুরোধে সমস্যা হয়েছে। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।");
  }

  const result = await createOrder({
    customer: customer.data,
    items,
    combos,
    expectedSubtotal: expected,
    idempotencyKey: key,
  });

  // অর্ডার সফল হলে তবেই Meta-কে জানানো
  if (result.ok) {
    await sendPurchaseEvent({
      orderNumber: result.orderNumber,
      value: expected,
      phone: customer.data.phone,
      contentIds: [
        ...items.map((i) => i.variantId),
        ...combos.flatMap((c) => c.lines.map((l) => l.variantId)),
      ],
    });
  }

  return result;
}