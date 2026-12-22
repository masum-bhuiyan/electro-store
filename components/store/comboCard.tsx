/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { imageSrcSet, imageUrl } from "@/lib/images";
import type { ComboSummary } from "@/modules/packages/queries";

// পণ্যের কার্ডের মতোই: ছবি, নাম, দাম। কার্ডে ক্লিক করলে প্যাকেজের পেজ খোলে
export default function ComboCard({ combo }: { combo: ComboSummary }) {
  const href = `/combos/${combo.slug}`;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white transition hover:shadow-md">
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className="flex aspect-square items-center justify-center overflow-hidden bg-white"
      >
        {combo.image ? (
          <img
            src={imageUrl(combo.image, 480)}
            srcSet={imageSrcSet(combo.image, [240, 480, 720])}
            sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
            alt=""
            loading="lazy"
            className="h-full w-full object-contain"
          />
        ) : (
          <span className="text-4xl font-bold text-gray-300">{combo.name[0]}</span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3 md:p-4">
        <p className="text-xs font-semibold tracking-wide text-brand-blue">
          Combo · {combo.itemCount} products
        </p>
        <h2 className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold text-brand-teal md:text-base">
          <Link href={href} className="hover:text-brand-blue">
            {combo.name}
          </Link>
        </h2>
        <p className="mt-2 text-lg font-bold text-brand-teal">
          {formatPrice(combo.total)}
        </p>
        {combo.saving > 0 && (
          <p className="text-xs font-semibold text-green-700">
            Save {formatPrice(combo.saving)}
          </p>
        )}
      </div>
    </article>
  );
}