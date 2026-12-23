"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { updatePackageLinesAction } from "@/app/(admin)/admin/(panel)/pos/packages/actions";
import type { SaleVariantRow } from "@/modules/sales/search";

const inputClass =
  "rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-600 focus:outline-none";

const moveClass =
  "h-10 w-9 rounded-md border border-gray-300 text-base hover:bg-blue-50 disabled:opacity-30";

export type EditorLine = {
  variantId: string;
  name: string;
  quantity: string;
  unitPrice: string;
  // এখনকার সাধারণ দাম (তুলনার জন্য)
  currentPrice: number;
  productActive: boolean;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function taka(n: number): string {
  return `৳${round2(n).toLocaleString("en-US")}`;
}

export default function PackageLinesEditor({
  packageId,
  initialLines,
  catalog,
}: {
  packageId: string;
  initialLines: EditorLine[];
  catalog: SaleVariantRow[];
}) {
  const router = useRouter();
  const submitLock = useRef(false);

  const [lines, setLines] = useState<EditorLine[]>(initialLines);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dirty, setDirty] = useState(false);

  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return catalog
      .filter((c) => words.every((w) => c.search.includes(w)))
      .slice(0, 8);
  }, [query, catalog]);

  const total = round2(
    lines.reduce(
      (s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0),
      0
    )
  );

  function change(variantId: string, patch: Partial<EditorLine>) {
    setLines((prev) =>
      prev.map((l) => (l.variantId === variantId ? { ...l, ...patch } : l))
    );
    setDirty(true);
    setMsg(null);
  }

  // from জায়গার লাইনটা তুলে to জায়গায় বসায়
  function move(from: number, to: number) {
    const target = Math.max(0, Math.min(lines.length - 1, to));
    if (target === from) return;
    setLines((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(target, 0, item);
      return next;
    });
    setDirty(true);
    setMsg(null);
  }

  // সিরিয়ালের ঘরে লেখা নম্বর অনুযায়ী সরানো
  function moveToSerial(from: number, input: HTMLInputElement) {
    const serial = Number(input.value);
    if (!Number.isInteger(serial) || serial < 1) {
      input.value = String(from + 1);
      return;
    }
    const target = Math.min(lines.length, serial) - 1;
    if (target === from) {
      input.value = String(from + 1);
      return;
    }
    move(from, target);
  }

  function remove(variantId: string) {
    setLines((prev) => prev.filter((l) => l.variantId !== variantId));
    setDirty(true);
    setMsg(null);
  }

  function add(row: SaleVariantRow) {
    if (lines.some((l) => l.variantId === row.id)) {
      setMsg({ ok: false, text: "এই পণ্য আগেই তালিকায় আছে। পরিমাণ বদলান।" });
      return;
    }
    setLines((prev) => [
      ...prev,
      {
        variantId: row.id,
        name: row.name,
        quantity: "1",
        unitPrice: String(row.price),
        currentPrice: row.price,
        productActive: true,
      },
    ]);
    setQuery("");
    setDirty(true);
    setMsg(null);
  }

  async function save() {
    if (submitLock.current) return;
    submitLock.current = true;
    setSaving(true);
    setMsg(null);
    try {
      const result = await updatePackageLinesAction(packageId, {
        items: lines.map((l) => ({
          variantId: l.variantId,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
      });
      if (result.ok) {
        setMsg({ ok: true, text: "লাইনগুলো সেভ হয়েছে।" });
        setDirty(false);
        router.refresh();
      } else {
        setMsg({ ok: false, text: result.message });
      }
    } catch {
      setMsg({ ok: false, text: "সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।" });
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <h2 className="mb-3 text-lg font-bold">প্যাকেজের পণ্য</h2>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">
          নতুন পণ্য যোগ করুন (নাম, SKU বা ব্র্যান্ড)
        </span>
        <input
          type="text"
          value={query}
          maxLength={60}
          onChange={(e) => setQuery(e.target.value)}
          className={`${inputClass} w-full`}
        />
      </label>

      {results.length > 0 && (
        <ul className="mt-2 divide-y divide-gray-100 rounded-md border border-gray-200">
          {results.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => add(r)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-blue-50"
              >
                <span>{r.name}</span>
                <span className="shrink-0 text-xs text-gray-500">
                  {taka(r.price)}
                  {lines.some((l) => l.variantId === r.id) && " · আছে"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
            <tr>
              <th className="px-2 py-2 font-medium">সিরিয়াল</th>
              <th className="px-2 py-2 font-medium">পণ্য</th>
              <th className="px-2 py-2 font-medium">পরিমাণ</th>
              <th className="px-2 py-2 font-medium">প্যাকেজ দাম</th>
              <th className="px-2 py-2 font-medium">এখনকার দাম</th>
              <th className="px-2 py-2 font-medium">মোট</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {lines.map((l, index) => {
              const qty = Number(l.quantity) || 0;
              const unit = Number(l.unitPrice) || 0;
              return (
                <tr
                  key={l.variantId}
                  className={l.productActive ? "" : "bg-red-50"}
                >
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-1">
                      <input
                        key={index}
                        type="text"
                        inputMode="numeric"
                        defaultValue={index + 1}
                        onBlur={(e) => moveToSerial(index, e.currentTarget)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        aria-label="সিরিয়াল"
                        className={`${inputClass} w-12 text-center`}
                      />
                      <button
                        type="button"
                        onClick={() => move(index, index - 1)}
                        disabled={index === 0}
                        aria-label="উপরে নিন"
                        className={moveClass}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, index + 1)}
                        disabled={index === lines.length - 1}
                        aria-label="নিচে নিন"
                        className={moveClass}
                      >
                        ↓
                      </button>
                    </div>
                  </td>
                  <td className="px-2 py-2">
                    {l.name}
                    {!l.productActive && (
                      <span className="ml-2 text-xs text-red-600">বন্ধ</span>
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={l.quantity}
                      onChange={(e) =>
                        change(l.variantId, { quantity: e.target.value })
                      }
                      aria-label="পরিমাণ"
                      className={`${inputClass} w-16 text-center`}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={l.unitPrice}
                      onChange={(e) =>
                        change(l.variantId, { unitPrice: e.target.value })
                      }
                      aria-label="প্যাকেজ দাম"
                      className={`${inputClass} w-24 text-right`}
                    />
                  </td>
                  <td className="px-2 py-2 text-gray-500">
                    {taka(l.currentPrice)}
                  </td>
                  <td className="px-2 py-2 font-medium">{taka(qty * unit)}</td>
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      onClick={() => remove(l.variantId)}
                      aria-label="বাদ দিন"
                      className="h-10 w-9 text-lg text-red-600"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {lines.length === 0 && (
          <p className="py-4 text-center text-sm text-gray-500">
            কোনো পণ্য নেই। উপরে খুঁজে যোগ করুন।
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          {lines.length}টি পণ্য · মোট{" "}
          <span className="text-lg font-bold">{taka(total)}</span>
        </p>
        <button
          type="button"
          disabled={saving || !dirty || lines.length === 0}
          onClick={() => void save()}
          className="min-h-11 rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-gray-300"
        >
          {saving ? "সেভ হচ্ছে..." : "সব লাইন সেভ করুন"}
        </button>
      </div>

      {dirty && !msg && (
        <p className="mt-2 text-xs text-yellow-700">
          পরিবর্তন সেভ করা হয়নি।
        </p>
      )}
      {msg && (
        <p
          className={`mt-2 rounded-md p-3 text-sm ${
            msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
          }`}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}