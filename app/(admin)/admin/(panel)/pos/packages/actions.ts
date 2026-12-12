"use server";

import { requirePermission } from "@/modules/auth/session";
import {
  createPackage,
  getPackageItems,
  searchPackages,
  type PackageItemRow,
  type PackageResult,
  type PackageSearchRow,
} from "@/modules/packages/admin";
import { validatePackage } from "@/modules/packages/validation";

// POS-এর মেমো থেকে প্যাকেজ হিসেবে সেভ
export async function savePackageAction(
  payload: unknown
): Promise<PackageResult> {
  await requirePermission("pos.sell");

  const checked = validatePackage(payload);
  if (!checked.ok) return { ok: false, message: checked.message };

  return createPackage(checked.data);
}

export async function searchPackagesAction(
  q: unknown
): Promise<PackageSearchRow[]> {
  await requirePermission("pos.sell");
  if (typeof q !== "string") return [];
  return searchPackages(q);
}

export async function getPackageItemsAction(
  id: unknown
): Promise<PackageItemRow[] | null> {
  await requirePermission("pos.sell");
  if (typeof id !== "string" || id.length === 0 || id.length > 50) return null;
  return getPackageItems(id);
}