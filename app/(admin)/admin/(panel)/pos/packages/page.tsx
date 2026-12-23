import Link from "next/link";
import HomeComboToggle from "@/components/admin/homeComboToggle";
import { requirePermission } from "@/modules/auth/session";
import { getAdminPackages } from "@/modules/packages/manage";
import { getShowHomeCombos } from "@/modules/settings/site";

export const dynamic = "force-dynamic";

function taka(n: number): string {
  return `৳${(Math.round(n * 100) / 100).toLocaleString("en-US")}`;
}

export default async function AdminPackagesPage() {
  await requirePermission("products.edit");

  const [items, showHomeCombos] = await Promise.all([
    getAdminPackages(),
    getShowHomeCombos(),
  ]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">প্যাকেজ</h1>
        <Link
          href="/admin/pos"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          POS-এ নতুন প্যাকেজ বানান
        </Link>
      </div>

      <div className="mb-4">
        <HomeComboToggle initial={showHomeCombos} />
      </div>

      <p className="mb-3 text-sm text-gray-500">
        {items.length}টা প্যাকেজ। নতুন প্যাকেজ POS-এর মেমো থেকে সেভ করতে হয়।
      </p>

      {items.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white p-8 text-center text-gray-500">
          এখনো কোনো প্যাকেজ নেই।
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-3 font-medium">নাম</th>
                <th className="px-4 py-3 font-medium">পণ্য</th>
                <th className="px-4 py-3 font-medium">মোট দাম</th>
                <th className="px-4 py-3 font-medium">ওয়েবসাইটে</th>
                <th className="px-4 py-3 font-medium">অবস্থা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/pos/packages/${p.id}`}
                      className="font-medium hover:text-blue-600"
                    >
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{p.itemCount}টি</td>
                  <td className="px-4 py-3">{taka(p.total)}</td>
                  <td className="px-4 py-3">
                    {p.showOnWebsite ? "দেখানো হয়" : "—"}
                  </td>
                  <td className="px-4 py-3">
                    {p.isActive ? (
                      <span className="text-green-700">চালু</span>
                    ) : (
                      <span className="text-gray-400">বন্ধ</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}