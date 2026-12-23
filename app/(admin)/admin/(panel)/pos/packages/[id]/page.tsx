import Link from "next/link";
import { notFound } from "next/navigation";
import PackageLinesEditor from "@/components/admin/packageLinesEditor";
import PackageSettingsForm from "@/components/admin/packageSettingsForm";
import { requirePermission } from "@/modules/auth/session";
import { getAdminPackage } from "@/modules/packages/manage";
import { getSaleCatalog } from "@/modules/sales/search";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

function taka(n: number): string {
  return `৳${(Math.round(n * 100) / 100).toLocaleString("en-US")}`;
}

export default async function AdminPackageEditPage({ params }: Props) {
  await requirePermission("products.edit");

  const { id } = await params;
  const pkg = await getAdminPackage(id);
  if (!pkg) notFound();

  // কেনা দাম এখানে দরকার নেই, তাই false
  const catalog = await getSaleCatalog(false);
  const inactiveCount = pkg.lines.filter((l) => !l.productActive).length;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          href="/admin/pos/packages"
          className="text-sm text-blue-600 hover:underline"
        >
          ← প্যাকেজের তালিকা
        </Link>
        <h1 className="mt-2 text-2xl font-bold">{pkg.name}</h1>
        <p className="text-sm text-gray-500">
          {pkg.lines.length}টি পণ্য · মোট {taka(pkg.total)}
        </p>
      </div>

      <PackageSettingsForm
        id={pkg.id}
        initial={{
          name: pkg.name,
          description: pkg.description ?? "",
          coverImage: pkg.coverImage ?? "",
          minPercent: pkg.minPercent,
          showOnWebsite: pkg.showOnWebsite,
          isActive: pkg.isActive,
        }}
      />

      {inactiveCount > 0 && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {inactiveCount}টা পণ্য এখন বন্ধ আছে। এগুলো POS-এ বসানোর সময় বাদ যাবে।
          চাইলে এখান থেকে বাদ দিতে পারেন।
        </p>
      )}

      <PackageLinesEditor
        key={pkg.lines.map((l) => `${l.id}:${l.quantity}:${l.unitPrice}`).join("|")}
        packageId={pkg.id}
        catalog={catalog}
        initialLines={pkg.lines.map((l) => ({
          variantId: l.variantId,
          name: l.name,
          quantity: String(l.quantity),
          unitPrice: String(l.unitPrice),
          currentPrice: l.currentPrice,
          productActive: l.productActive,
        }))}
      />
    </div>
  );
}