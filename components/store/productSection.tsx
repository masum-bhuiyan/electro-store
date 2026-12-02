import Link from "next/link";
import ProductCard from "@/components/store/productCard";
import { en } from "@/lib/messages";
import type { ProductListItem } from "@/modules/products/queries";

type Props = {
  title: string;
  items: ProductListItem[];
  viewAllHref?: string;
  tone?: "mist" | "white";
  footer?: React.ReactNode;
};

export default function ProductSection({
  title,
  items,
  viewAllHref,
  tone = "mist",
  footer,
}: Props) {
  // প্রোডাক্ট না থাকলে পুরো সেকশন লুকানো
  if (items.length === 0) return null;

  return (
    <section className={tone === "mist" ? "bg-brand-mist" : "bg-white"}>
      <div className="mx-auto max-w-6xl px-4 py-8 md:py-12">
        <div className="mb-5 flex items-baseline justify-between gap-3 md:mb-7">
          <h2 className="font-heading text-2xl font-semibold text-brand-teal md:text-3xl">
            {title}
          </h2>
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="shrink-0 font-semibold text-brand-blue hover:underline"
            >
              {en.home.viewAll} →
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        {footer}
      </div>
    </section>
  );
}