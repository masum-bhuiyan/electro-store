import type { Metadata } from "next";
import Link from "next/link";
import BrandStrip from "@/components/store/brandStrip";
import CategoryGrid from "@/components/store/categoryGrid";
import ComboSection from "@/components/store/comboSection";
import Hero from "@/components/store/hero";
import ProductSection from "@/components/store/productSection";
import YoutubeSection from "@/components/store/youtubeSection";
import {
  BEST_SELLING_COUNT,
  HOME_CATEGORY_SECTIONS,
  HOME_LABELS,
  JUST_FOR_YOU_COUNT,
  SECTION_PRODUCT_COUNT,
} from "@/lib/homeSections";
import { en } from "@/lib/messages";
import { SHOP_NAME } from "@/lib/site";
import { getStoreCategories } from "@/modules/catalog/queries";
import { getWebsiteCombos } from "@/modules/packages/queries";
import { getBestSelling, getRandomProducts } from "@/modules/products/bestSelling";
import { getProducts } from "@/modules/products/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${SHOP_NAME} | Original Mobile Repair Tools in Bangladesh`,
  description:
    "Original mobile repair tools at honest prices. Authorized dealer of Sugon, ATTEN, Mechanic and more. Cash on delivery across Bangladesh.",
};

export default async function HomePage() {
  const [categories, best, categorySections, combos] = await Promise.all([
    getStoreCategories(),
    getBestSelling(BEST_SELLING_COUNT),
    Promise.all(
      HOME_CATEGORY_SECTIONS.map(async (s) => ({
        title: s.title,
        slug: s.slug,
        items: (await getProducts({ category: s.slug })).items.slice(
          0,
          SECTION_PRODUCT_COUNT
        ),
      }))
    ),
    getWebsiteCombos(),
  ]);

  // "Just For You"-তে আগের সেকশনের প্রোডাক্ট আবার আসবে না
  const shownIds = [...best, ...categorySections.flatMap((s) => s.items)].map(
    (p) => p.id
  );
  const justForYou = await getRandomProducts(JUST_FOR_YOU_COUNT, shownIds, "jfy");

  // যে সেকশনে প্রোডাক্ট আছে সেগুলো পরপর, মাঝে মাঝে রং বদলে
  const blocks = [
    { key: "best", title: HOME_LABELS.bestSelling, items: best, href: "/products" },
    ...categorySections.map((s) => ({
      key: s.slug,
      title: s.title,
      items: s.items,
      href: `/category/${s.slug}`,
    })),
  ].filter((b) => b.items.length > 0);

  const lastTone = blocks.length % 2 === 0 ? "mist" : "white";

  return (
    <>
      <Hero />
      <CategoryGrid categories={categories} />
      <ComboSection combos={combos.slice(0, 4)} />

      {blocks.map((b, i) => (
        <ProductSection
          key={b.key}
          title={b.title}
          items={b.items}
          viewAllHref={b.href}
          tone={i % 2 === 0 ? "mist" : "white"}
        />
      ))}

      <ProductSection
        title={HOME_LABELS.justForYou}
        items={justForYou}
        tone={lastTone}
        footer={
          <div className="mt-8 text-center">
            <Link
              href="/products"
              className="inline-flex min-h-12 items-center justify-center rounded-full border-2 border-brand-blue px-8 font-semibold text-brand-blue transition hover:bg-brand-blue hover:text-white"
            >
              {HOME_LABELS.viewMore} ↓
            </Link>
            <p className="mt-6 text-sm">
              <Link
                href="/track"
                className="text-gray-600 underline hover:text-brand-blue"
              >
                {en.home.track}
              </Link>
            </p>
          </div>
        }
      />

      <BrandStrip />
      <YoutubeSection />
    </>
  );
}