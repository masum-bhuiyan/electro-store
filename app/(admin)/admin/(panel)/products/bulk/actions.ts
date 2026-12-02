"use server";

import { requirePermission } from "@/modules/auth/session";
import { applyBulkAction, validateBulkAction } from "@/modules/products/bulk-actions";
import { saveBulkRows, validateBulkRows } from "@/modules/products/bulk";

export type BulkSaveResult =
  | { ok: true; saved: number }
  | { ok: false; message: string; errors?: Record<string, string> };

export async function saveBulkProductsAction(input: unknown): Promise<BulkSaveResult> {
  await requirePermission("products.edit");

  const result = validateBulkRows(input);
  if (!result.ok) {
    return { ok: false, message: result.message, errors: result.errors };
  }

  try {
    const saved = await saveBulkRows(result.rows);
    return { ok: true, saved };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "সেভ করা যায়নি। আবার চেষ্টা করুন।",
    };
  }
}

export type BulkApplyResult =
  | { ok: true; changed: number; skipped: number; skipReason: string }
  | { ok: false; message: string };

export async function applyBulkProductAction(input: unknown): Promise<BulkApplyResult> {
  await requirePermission("products.edit");

  const result = validateBulkAction(input);
  if (!result.ok) return { ok: false, message: result.message };

  try {
    const out = await applyBulkAction(result.ids, result.action);
    return { ok: true, ...out };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "বদল করা যায়নি। আবার চেষ্টা করুন।",
    };
  }
}