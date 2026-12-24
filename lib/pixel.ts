export type PixelEvent = "view" | "cart" | "checkout" | "purchase";

export type PixelItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
};

const NAMES = {
  view: { meta: "ViewContent", tiktok: "ViewContent", ga4: "view_item" },
  cart: { meta: "AddToCart", tiktok: "AddToCart", ga4: "add_to_cart" },
  checkout: { meta: "InitiateCheckout", tiktok: "InitiateCheckout", ga4: "begin_checkout" },
  purchase: { meta: "Purchase", tiktok: "Purchase", ga4: "purchase" },
} as const;

type PixelWindow = Window & {
  fbq?: (...args: unknown[]) => void;
  ttq?: { track: (...args: unknown[]) => void };
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
};

// script দেরিতে load হতে পারে, তাই ১০ সেকেন্ড পর্যন্ত অপেক্ষা
function whenReady(ready: () => boolean, run: () => void, tries = 0) {
  if (ready()) run();
  else if (tries < 20) setTimeout(() => whenReady(ready, run, tries + 1), 500);
}

export function trackEvent(
  event: PixelEvent,
  items: PixelItem[],
  value: number,
  orderId?: string
) {
  if (typeof window === "undefined" || items.length === 0) return;

  const w = window as PixelWindow;
  const name = NAMES[event];
  const money = { value: Math.round(value * 100) / 100, currency: "BDT" };
  const ga4Data = {
    ...money,
    ...(orderId ? { transaction_id: orderId } : {}),
    items: items.map((i) => ({
      item_id: i.id,
      item_name: i.name,
      price: i.price,
      quantity: i.quantity,
    })),
  };

  whenReady(
    () => Boolean(w.fbq),
    () =>
      w.fbq?.(
        "track",
        name.meta,
        { ...money, content_type: "product", content_ids: items.map((i) => i.id) },
        orderId ? { eventID: orderId } : undefined
      )
  );

  whenReady(
    () => Boolean(w.ttq),
    () =>
      w.ttq?.track(name.tiktok, {
        ...money,
        contents: items.map((i) => ({
          content_id: i.id,
          content_type: "product",
          content_name: i.name,
          price: i.price,
          quantity: i.quantity,
        })),
      })
  );

  whenReady(
    () => Boolean(w.gtag),
    () => w.gtag?.("event", name.ga4, ga4Data)
  );

  // Tag Manager-এর জন্য
  (w.dataLayer = w.dataLayer || []).push({ event: name.ga4, ecommerce: ga4Data });
}