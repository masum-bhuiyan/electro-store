import Link from "next/link";
import ComboCard from "@/components/store/comboCard";
import type { ComboSummary } from "@/modules/packages/queries";
import { getShowHomeCombos } from "@/modules/settings/site";

export default async function ComboSection({
  combos,
}: {
  combos: ComboSummary[];
}) {
  if (combos.length === 0) return null;
  if (!(await getShowHomeCombos())) return null;

  return (
    <section className="bg-white py-8 md:py-12">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="font-heading text-xl font-semibold text-brand-teal md:text-2xl">
            Combo Packages
          </h2>
          <Link
            href="/combos"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-blue hover:underline"
          >
            View all →
          </Link>
        </div>

        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {combos.map((c) => (
            <li key={c.id}>
              <ComboCard combo={c} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}