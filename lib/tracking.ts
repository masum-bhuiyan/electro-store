export const TRACKING_FIELDS = [
  { key: "gtmId", label: "Google Tag Manager ID", hint: "GTM-XXXXXXX", pattern: /^GTM-[A-Z0-9]{4,12}$/, upper: true },
  { key: "ga4Id", label: "GA4 Measurement ID", hint: "G-XXXXXXXXXX", pattern: /^G-[A-Z0-9]{4,15}$/, upper: true },
  { key: "metaPixelId", label: "Meta Pixel ID", hint: "শুধু সংখ্যা", pattern: /^\d{8,20}$/, upper: false },
  { key: "tiktokPixelId", label: "TikTok Pixel ID", hint: "অক্ষর ও সংখ্যা", pattern: /^[A-Z0-9]{15,30}$/, upper: true },
  { key: "googleVerify", label: "Search Console verification", hint: "meta tag-এর content-এর অংশটুকু", pattern: /^[A-Za-z0-9_-]{20,100}$/, upper: false },
] as const;

export type TrackingKey = (typeof TRACKING_FIELDS)[number]["key"];
export type TrackingSettings = Record<TrackingKey, string>;

export function emptyTracking(): TrackingSettings {
  return { gtmId: "", ga4Id: "", metaPixelId: "", tiktokPixelId: "", googleVerify: "" };
}

export function validateTracking(
  payload: unknown
): { ok: true; data: TrackingSettings } | { ok: false; message: string } {
  const p = (payload ?? {}) as Record<string, unknown>;
  const data = emptyTracking();

  for (const f of TRACKING_FIELDS) {
    const raw = p[f.key];
    let value = typeof raw === "string" ? raw.trim() : "";
    if (f.upper) value = value.toUpperCase();
    if (value !== "" && !f.pattern.test(value)) {
      return { ok: false, message: `${f.label} ঠিক নেই।` };
    }
    data[f.key] = value;
  }
  return { ok: true, data };
}