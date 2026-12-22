import type { Metadata } from "next";
import Link from "next/link";
import ComboCard from "@/components/store/comboCard";
import { buttonClass } from "@/components/ui/button";
import { SHOP_NAME } from "@/lib/site";
import { getWebsiteCombos } from "@/modules/packages/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `Combo Packages | ${SHOP_NAME}`,
  description:
    "Ready-made mobile repair tool combo packages at special prices. Customize the items you need.",
};

export default async function CombosPage() {
  const combos = await getWebsiteCombos();

  return (
    <div>
      <h1 className="font-heading text-2xl font-semibold text-brand-teal md:text-3xl">
        Combo Packages
      </h1>
      <p className="mt-2 max-w-2xl text-gray-700">
        Ready-made tool sets at special prices. You can change the quantity or
        remove items you don&apos;t need.
      </p>

      {combos.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-lg text-gray-700">
            No combo packages are available right now.
          </p>
          <Link href="/products" className={`${buttonClass("primary", "lg")} mt-5`}>
            Shop all products
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
          {combos.map((c) => (
            <ComboCard key={c.id} combo={c} />
          ))}
        </div>
      )}
    </div>
  );
}