"use server";

import { requirePermission } from "@/modules/auth/session";
import { getCustomerHistory } from "@/modules/sales/customerHistory";

export async function getCustomerHistoryAction(customerId: string) {
  await requirePermission("pos.sell");

  if (typeof customerId !== "string" || !customerId || customerId.length > 40) {
    return null;
  }
  return getCustomerHistory(customerId);
}