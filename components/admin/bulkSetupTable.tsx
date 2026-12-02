"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { saveSetupAction } from "@/app/(admin)/admin/(panel)/products/bulk/setup/actions";
import type { SetupVariantRow } from "@/modules/products/bulkSetup";

type Row = SetupVariantRow & {
  stockText: string;
  costText: string;
  baseStock: string;
  baseCost: string;
};

const inputClass =
  "w-28 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none";

function toRow(v: SetupVariantRow): Row {
  const stock = String(v.stock);
  const cost = v.costPrice === null ? "" : String(v.costPrice);
  return { ...v, stockText: stock, costText: cost, baseStock: stock, baseCost: cost };
}

function isDirty(r: Row): boolean {
  return !r.locked && (r.stockText !== r.baseStock || r.costText !== r.baseCost);
}

export default function BulkSetupTable({ items }: { items: SetupVariantRow[] }) {
  const router = useRouter();
  const submitLock = useRef(false);
  const [rows, setRows] = useState<Row[]>(() => items.map(toRow));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const dirtyCount = rows.filter(isDirty).length;

  useEffect(() => {
    setRows(items.map(toRow));
  }, [items]);

  useEffect(() => {
    if (dirtyCount === 0) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirtyCount]);

  function update(id: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.variantId === id ? { ...r, ...patch } : r)));
  }

  async function handleSave() {
    if (submitLock.current || dirtyCount === 0) return;
    if (!window.confirm(`${dirtyCount}টা ভ্যারিয়ান্টের স্টক ও ক্রয় মূল্য সেভ করবেন?`)) return;

    submitLock.current = true;
    setSaving(true);
    setMessage(null);
    setErrors({});

    const payload = rows.filter(isDirty).map((r) => ({
      variantId: r.variantId,
      stock: r.stockText,
      costPrice: r.costText,
    }));

    try {
      const result = await saveSetupAction(payload);
      if (result.ok) {
        setMessage({ type: "ok", text: `✅ ${result.changed}টা সংরক্ষণ হয়েছে।` });
        router.refresh();
      } else {
        setMessage({ type: "error", text: result.message });
        if (result.errors) setErrors(result.errors);
      }
    } catch {
      setMessage({ type: "error", text: "সংযোগে সমস্যা হয়েছে। ইন্টারনেট দেখে আবার চেষ্টা করুন।" });
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  }

  return (
    <div>
      {message && (
        <p
          className={
            message.type === "ok"
              ? "mb-4 rounded-md bg-green-50 p-3 text-sm text-green-800"
              : "mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700"
          }
        >
          {message.text}
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
            <tr>
              <th className="px-3 py-3 font-medium">প্রোডাক্ট</th>
              <th className="px-3 py-3 font-medium">SKU</th>
              <th className="px-3 py-3 font-medium">ক্রয় মূল্য (৳)</th>
              <th className="px-3 py-3 font-medium">স্টক</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {rows.map((r) => (
              <tr key={r.variantId} className={isDirty(r) ? "bg-yellow-50" : undefined}>
                <td className="px-3 py-2">
                  <p className="font-medium">{r.productName}</p>
                  {r.label && <p className="text-xs text-gray-500">{r.label}</p>}
                  {errors[r.variantId] && (
                    <p className="mt-1 text-xs text-red-600">{errors[r.variantId]}</p>
                  )}
                </td>
                <td className="px-3 py-2 font-mono text-xs text-gray-600">{r.sku}</td>
                {r.locked ? (
                  <td colSpan={2} className="px-3 py-2 text-xs text-gray-500">
                    🔒 ক্রয় এন্ট্রি আছে (ক্রয় মূল্য {r.costPrice ?? "—"}, স্টক {r.stock})। এখানে বদলানো যাবে না।
                  </td>
                ) : (
                  <>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={r.costText}
                        maxLength={11}
                        onChange={(e) => update(r.variantId, { costText: e.target.value })}
                        className={inputClass}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={r.stockText}
                        maxLength={7}
                        onChange={(e) => update(r.variantId, { stockText: e.target.value })}
                        className={inputClass}
                      />
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 -mb-5 mt-4 flex flex-wrap items-center gap-4 border-t border-gray-200 bg-white px-4 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.08)] lg:-mx-8 lg:px-8">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || dirtyCount === 0}
          className="rounded-md bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
        >
          {saving ? "সংরক্ষণ হচ্ছে..." : `সংরক্ষণ করুন (${dirtyCount}টা বদল)`}
        </button>
        <p className="text-sm text-gray-500">
          ক্রয় মূল্য ফাঁকা রাখলে বদলাবে না। হলুদ সারি = বদলানো।
        </p>
      </div>
    </div>
  );
}