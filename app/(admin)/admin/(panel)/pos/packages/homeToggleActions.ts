"use server";

import { requirePermission } from "@/modules/auth/session";
import { setShowHomeCombos } from "@/modules/settings/site";

export async function setHomeCombosAction(
  show: boolean
): Promise<{ ok: boolean }> {
  await requirePermission("products.edit");
  if (typeof show !== "boolean") return { ok: false };

  try {
    await setShowHomeCombos(show);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}