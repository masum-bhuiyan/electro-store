import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { SITE_URL } from "@/lib/site";
import { getTrackingSettings } from "@/modules/settings/tracking";

const API_VERSION = "v26.0";

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

// 01XXXXXXXXX -> 8801XXXXXXXXX (Meta দেশের code-সহ নম্বর চায়)
function phoneForMeta(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("01") ? `88${digits}` : digits;
}

export async function sendPurchaseEvent(order: {
  orderNumber: string;
  value: number;
  phone: string;
  contentIds: string[];
}): Promise<void> {
  try {
    const token = process.env.META_CAPI_TOKEN;
    if (!token) return;

    const { metaPixelId } = await getTrackingSettings();
    if (!metaPixelId) return;

    const h = await headers();
    const c = await cookies();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim();
    const userAgent = h.get("user-agent");
    const fbp = c.get("_fbp")?.value;
    const fbc = c.get("_fbc")?.value;

    const testCode = process.env.META_CAPI_TEST_CODE;
    const body = {
      access_token: token,
      ...(testCode ? { test_event_code: testCode } : {}),
      data: [
        {
          event_name: "Purchase",
          event_time: Math.floor(Date.now() / 1000),
          // browser pixel-ও এই ID পাঠায়, তাই দুইবার গোনা হয় না
          event_id: order.orderNumber,
          action_source: "website",
          event_source_url: `${SITE_URL}/checkout`,
          user_data: {
            ph: [hash(phoneForMeta(order.phone))],
            country: [hash("bd")],
            ...(ip ? { client_ip_address: ip } : {}),
            ...(userAgent ? { client_user_agent: userAgent } : {}),
            ...(fbp ? { fbp } : {}),
            ...(fbc ? { fbc } : {}),
          },
          custom_data: {
            value: order.value,
            currency: "BDT",
            content_type: "product",
            content_ids: order.contentIds,
          },
        },
      ],
    };

    // ক্রেতাকে অপেক্ষা না করিয়ে, response যাওয়ার পর পাঠায়
    after(async () => {
      try {
        const res = await fetch(
          `https://graph.facebook.com/${API_VERSION}/${metaPixelId}/events`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(5000),
          }
        );
        if (!res.ok) console.error("Meta CAPI failed:", res.status);
      } catch {
        console.error("Meta CAPI request error");
      }
    });
  } catch {
    // tracking-এর কোনো সমস্যায় order আটকাবে না
    console.error("Meta CAPI setup error");
  }
}
