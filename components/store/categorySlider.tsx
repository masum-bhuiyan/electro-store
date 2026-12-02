"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/icon";
import { imageUrl, isAllowedImageUrl } from "@/lib/images";
import { en } from "@/lib/messages";

export type SliderCategory = {
  id: string;
  name: string;
  slug: string;
  productCount: number;
  image: string | null;
};

const itemClass =
  "w-[26%] shrink-0 snap-start sm:w-[20%] md:w-[calc((100%-5rem)/6)]";
const cardClass =
  "flex h-full flex-col items-center rounded-xl border border-gray-200 bg-white p-3 text-center transition hover:shadow-md";

export default function CategorySlider({
  items,
  total,
}: {
  items: SliderCategory[];
  total: number;
}) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update, items]);

  function scrollByPage(direction: 1 | -1) {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  }

  const arrow =
    "absolute top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-brand-orange text-lg font-bold text-brand-teal shadow-md transition md:flex";

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Previous categories"
        onClick={() => scrollByPage(-1)}
        className={`${arrow} -left-3 ${canLeft ? "" : "pointer-events-none opacity-0"}`}
      >
        ‹
      </button>
      <button
        type="button"
        aria-label="Next categories"
        onClick={() => scrollByPage(1)}
        className={`${arrow} -right-3 ${canRight ? "" : "pointer-events-none opacity-0"}`}
      >
        ›
      </button>

      <ul
        ref={trackRef}
        onScroll={update}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <li className={itemClass}>
          <Link href="/products" className={cardClass}>
            <span className="flex aspect-square w-full items-center justify-center rounded-lg bg-brand-mist">
              <Icon name="tool" size={32} className="text-brand-blue" />
            </span>
            <span className="mt-2 line-clamp-2 min-h-8 text-xs font-semibold text-brand-teal md:text-sm">
              {en.category.allProducts}
            </span>
            <span className="text-[11px] text-gray-500 md:text-xs">
              {en.category.products(total)}
            </span>
          </Link>
        </li>

        {items.map((c) => {
          const image = c.image && isAllowedImageUrl(c.image) ? c.image : null;
          return (
            <li key={c.id} className={itemClass}>
              <Link href={`/category/${c.slug}`} className={cardClass}>
                <span className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-white">
                  {image ? (
                    <img
                      src={imageUrl(image, 240)}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Icon name="tool" size={32} className="text-brand-blue" />
                  )}
                </span>
                <span className="mt-2 line-clamp-2 min-h-8 text-xs font-semibold text-brand-teal md:text-sm">
                  {c.name}
                </span>
                <span className="text-[11px] text-gray-500 md:text-xs">
                  {en.category.products(c.productCount)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}