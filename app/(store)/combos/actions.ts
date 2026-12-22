"use server";

import {
  searchComboAddable,
  type ComboAddRow,
} from "@/modules/packages/search";

// পাবলিক সার্চ: লগইন লাগে না, তাই লেখা যাচাই করে সর্বোচ্চ ৮টা ফেরত
export async function searchComboProductsAction(
  q: unknown
): Promise<ComboAddRow[]> {
  if (typeof q !== "string") return [];
  const term = q.trim();
  if (term.length < 2 || term.length > 50) return [];
  return searchComboAddable(term);
}