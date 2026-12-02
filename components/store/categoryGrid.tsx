import CategorySlider from "@/components/store/categorySlider";
import { en } from "@/lib/messages";
import { getCategoryImages } from "@/modules/catalog/categoryImages";
import type { StoreCategory } from "@/modules/catalog/queries";

export default async function CategoryGrid({
  categories,
}: {
  categories: StoreCategory[];
}) {
  if (categories.length === 0) return null;

  const images = await getCategoryImages();
  const items = categories.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    productCount: c.productCount,
    image: images[c.id] ?? null,
  }));
  const total = categories.reduce((sum, c) => sum + c.productCount, 0);

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 md:py-10">
      <h2 className="mb-5 font-heading text-2xl font-semibold text-brand-teal md:mb-7 md:text-3xl">
        {en.category.shopBy}
      </h2>
      <CategorySlider items={items} total={total} />
    </section>
  );
}