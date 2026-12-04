import Link from "next/link";
import { formatPrice } from "@/lib/format";
import type { ReturnRow } from "@/modules/returns/search";

export default function ReturnSearch({
  title,
  placeholder,
  term,
  rows,
}: {
  title: string;
  placeholder: string;
  term: string;
  rows: ReturnRow[];
}) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{title}</h1>

      <form method="get" className="flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={term}
          maxLength={50}
          autoFocus
          placeholder={placeholder}
          className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3"
        />
        <button
          type="submit"
          className="min-h-11 rounded-lg bg-blue-600 px-5 font-semibold text-white"
        >
          খুঁজুন
        </button>
      </form>

      <p className="text-sm text-gray-600">
        {term ? "খোঁজার ফল" : "সাম্প্রতিক বিল"} (সর্বোচ্চ ২০টা)
      </p>

      {rows.length === 0 && <p>কোনো বিল পাওয়া যায়নি।</p>}

      <ul className="space-y-2">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-4"
          >
            <div>
              <p className="font-semibold">{row.title}</p>
              <p className="text-sm text-gray-600">{row.detail}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-bold">{formatPrice(row.amount)}</span>
              <Link
                href={row.href}
                className="inline-flex min-h-11 items-center rounded-lg border-2 border-blue-600 px-4 font-semibold text-blue-600"
              >
                ফেরত করুন
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}