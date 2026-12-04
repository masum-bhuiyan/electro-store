import ReturnSearch from "@/components/admin/returnSearch";
import { requirePermission } from "@/modules/auth/session";
import { findPurchaseBills } from "@/modules/returns/search";

export const dynamic = "force-dynamic";

export default async function PurchaseReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requirePermission("purchase.manage");
  const { q } = await searchParams;
  const term = String(q ?? "").trim().slice(0, 50);

  return (
    <ReturnSearch
      title="ক্রয় ফেরত"
      placeholder="ক্রয় নম্বর, বিল নম্বর, সাপ্লায়ার বা পণ্য"
      term={term}
      rows={await findPurchaseBills(term)}
    />
  );
}