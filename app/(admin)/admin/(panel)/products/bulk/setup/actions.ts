"use server";

import { requirePermission } from "@/modules/auth/session";
import { saveSetupRows, validateSetupRows } from "@/modules/products/bulkSetup";

export type SetupActionResult =
  | { ok: true; changed: number }
  | { ok: false; message: string; errors?: Record<string, string> };

export async function saveSetupAction(input: unknown): Promise<SetupActionResult> {
  // শুধু মালিক (ownerFinance.view মালিক ছাড়া কেউ পায় না)
  const staff = await requirePermission("ownerFinance.view");

  const result = validateSetupRows(input);
  if (!result.ok) {
    return { ok: false, message: result.message, errors: result.errors };
  }
  return saveSetupRows(result.rows, staff.name);
}