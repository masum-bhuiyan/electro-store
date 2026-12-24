import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ComboBuilder from "@/components/store/comboBuilder";
import { imageUrl } from "@/lib/images";
import { SHOP_NAME } from "@/lib/site";
import PixelView from "@/components/store/pixelView";
import { getWebsiteComboBySlug } from "@/modules/packages/queries";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const pkg = await getWebsiteComboBySlug(slug);
  if (!pkg) return { title: "Combo not found" };

  return {
    title: `${pkg.name} | ${SHOP_NAME}`,
    description: (
      pkg.description?.replace(/\s+/g, " ").trim() ||
      `${pkg.name} - ${pkg.itemCount} mobile repair tools combo, ${SHOP_NAME}`
    ).slice(0, 160),
    openGraph: pkg.image ? { images: [{ url: imageUrl(pkg.image, 1200) }] } : undefined,
  };
}

export default async function ComboDetailPage({ params }: Props) {
  const { slug } = await params;
  const pkg = await getWebsiteComboBySlug(slug);
  if (!pkg) notFound();

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-600">
        <Link href="/" className="hover:text-brand-blue">
          Home
        </Link>
        {" / "}
        <Link href="/combos" className="hover:text-brand-blue">
          Combo Packages
        </Link>
        {" / "}
        <span className="font-semibold text-brand-teal">{pkg.name}</span>
      </nav>

      <ComboBuilder pkg={pkg} />
            <PixelView
        items={pkg.lines.map((l) => ({
          id: l.variantId,
          name: l.name,
          price: l.packagePrice,
          quantity: l.quantity,
        }))}
        value={pkg.total}
      />
    </div>
  );
}