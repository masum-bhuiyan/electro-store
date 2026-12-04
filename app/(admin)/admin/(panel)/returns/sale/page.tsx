import ReturnSearch from "@/components/admin/returnSearch";
import { requirePermission } from "@/modules/auth/session";
import { findSaleBills } from "@/modules/returns/search";

export const dynamic = "force-dynamic";

export default async function SaleReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requirePermission("pos.sell");
  const { q } = await searchParams;
  const term = String(q ?? "").trim().slice(0, 50);

  return (
    <ReturnSearch
      title="বিক্রয় ফেরত"
      placeholder="মেমো নম্বর, ক্রেতার নাম, ফোন বা পণ্য"
      term={term}
      rows={await findSaleBills(term)}
    />
  );
}