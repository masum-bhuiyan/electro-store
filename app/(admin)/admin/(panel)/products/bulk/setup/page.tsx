import Link from "next/link";
import BulkSetupTable from "@/components/admin/bulkSetupTable";
import { requirePermission } from "@/modules/auth/session";
import { ADMIN_PAGE_SIZE, ADMIN_PAGE_SIZES } from "@/modules/products/admin";
import { getSetupVariants } from "@/modules/products/bulkSetup";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function BulkSetupPage({ searchParams }: Props) {
  // শুধু মালিক
  await requirePermission("ownerFinance.view");

  const sp = await searchParams;
  const q = first(sp.q)?.trim() || undefined;
  const pageNumber = Math.floor(Number(first(sp.page))) || 1;
  const perNumber = Math.floor(Number(first(sp.per))) || undefined;

  const { items, total, page, pageSize, totalPages } = await getSetupVariants({
    q,
    page: pageNumber,
    pageSize: perNumber,
  });

  const base = "/admin/products/bulk/setup";
  function buildHref(target: number, size: number): string {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (size !== ADMIN_PAGE_SIZE) params.set("per", String(size));
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return query ? `${base}?${query}` : base;
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">প্রাথমিক সেটআপ: ক্রয় মূল্য ও স্টক</h1>
        <Link href="/admin/products/bulk" className="text-sm text-blue-600 underline">
          ← বাল্ক এডিট
        </Link>
      </div>

      <p className="mb-4 rounded-md bg-yellow-50 p-3 text-sm text-yellow-900">
        শুধু প্রথমবার মাল তোলার জন্য। যে ভ্যারিয়ান্টে ক্রয় এন্ট্রি হয়ে গেছে সেটা লক থাকবে।
        এরপর থেকে মাল কেনা হলে ক্রয় এন্ট্রি ব্যবহার করুন।
      </p>

      <form action={base} method="get" className="mb-4 flex gap-3">
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="নাম, ব্র্যান্ড, SKU বা বারকোড দিয়ে খুঁজুন"
          className="flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
        {pageSize !== ADMIN_PAGE_SIZE && <input type="hidden" name="per" value={pageSize} />}
        <button
          type="submit"
          className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium hover:bg-gray-50"
        >
          খুঁজুন
        </button>
      </form>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-gray-500">মোট {total}টি ভ্যারিয়ান্ট</p>
        <div className="flex items-center gap-2">
          <span className="text-gray-500">প্রতি পেজে:</span>
          {ADMIN_PAGE_SIZES.map((size) => (
            <Link
              key={size}
              href={buildHref(1, size)}
              className={
                size === pageSize
                  ? "rounded-md bg-blue-600 px-3 py-1 font-medium text-white"
                  : "rounded-md border border-gray-300 bg-white px-3 py-1 hover:bg-gray-50"
              }
            >
              {size}
            </Link>
          ))}
        </div>
      </div>

      {items.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white p-8 text-center text-gray-500">
          {q ? "এই শর্তে কিছু মেলেনি।" : "কোনো প্রোডাক্ট নেই।"}
        </p>
      ) : (
        <BulkSetupTable key={`${q ?? ""}-${page}-${pageSize}`} items={items} />
      )}

      {totalPages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4 text-sm">
          {page > 1 ? (
            <Link href={buildHref(page - 1, pageSize)} className="text-blue-600 underline">
              ← আগের
            </Link>
          ) : (
            <span className="text-gray-300">← আগের</span>
          )}
          <span className="text-gray-600">
            পেজ {page} / {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={buildHref(page + 1, pageSize)} className="text-blue-600 underline">
              পরের →
            </Link>
          ) : (
            <span className="text-gray-300">পরের →</span>
          )}
        </div>
      )}
    </div>
  );
}