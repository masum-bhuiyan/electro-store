"use server";

import { validateTracking } from "@/lib/tracking";
import { requirePermission } from "@/modules/auth/session";
import { saveTrackingSettings } from "@/modules/settings/tracking";

export async function saveTrackingAction(
  payload: unknown
): Promise<{ ok: boolean; message: string }> {
  await requirePermission("staff.manage");

  const checked = validateTracking(payload);
  if (!checked.ok) return { ok: false, message: checked.message };

  try {
    await saveTrackingSettings(checked.data);
    return { ok: true, message: "সেভ হয়েছে।" };
  } catch {
    return { ok: false, message: "সেভ হয়নি। আবার চেষ্টা করুন।" };
  }
}