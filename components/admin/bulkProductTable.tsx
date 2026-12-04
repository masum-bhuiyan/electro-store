"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  applyBulkProductAction,
  saveBulkProductsAction,
} from "@/app/(admin)/admin/(panel)/products/bulk/actions";
import UnsavedGuard from "@/components/admin/unsavedGuard";
import type { BulkProductRow } from "@/modules/products/bulk";

type Opt = { id: string; name: string };

// পাইকারি ৪টা ঘর (লেখা হিসেবে রাখি, সার্ভারে যাচাই হয়)
type Wh = { q1: string; p1: string; q2: string; p2: string };

type Row = {
  id: string;
  name: string;
  memoName: string;
  imageUrl: string | null;
  brandName: string;
  categoryName: string;
  totalStock: number;
  variantCount: number;
  variantId: string | null;
  price: string;
  comparePrice: string;
  wh: Wh;
  isActive: boolean;
  baseName: string;
  baseMemo: string;
  basePrice: string;
  baseCompare: string;
  baseWh: Wh;
  baseActive: boolean;
};

const inputClass =
  "w-28 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none";
const whClass =
  "w-20 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none";
const nameClass =
  "w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm focus:border-blue-600 focus:outline-none";
const selectClass =
  "rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-600 focus:outline-none";

const numText = (n: number | null | undefined) =>
  n === null || n === undefined ? "" : String(n);

function toRow(p: BulkProductRow): Row {
  const price = p.price === null ? "" : String(p.price);
  const compare = p.comparePrice === null ? "" : String(p.comparePrice);
  const memo = p.memoName ?? "";
  const wh: Wh = {
    q1: numText(p.wholesale?.wholesaleQty1),
    p1: numText(p.wholesale?.wholesalePrice1),
    q2: numText(p.wholesale?.wholesaleQty2),
    p2: numText(p.wholesale?.wholesalePrice2),
  };
  return {
    id: p.id,
    name: p.name,
    memoName: memo,
    imageUrl: p.imageUrl,
    brandName: p.brandName,
    categoryName: p.categoryName,
    totalStock: p.totalStock,
    variantCount: p.variantCount,
    variantId: p.variantId,
    price,
    comparePrice: compare,
    wh,
    isActive: p.isActive,
    baseName: p.name,
    baseMemo: memo,
    basePrice: price,
    baseCompare: compare,
    baseWh: wh,
    baseActive: p.isActive,
  };
}

function isNameDirty(r: Row): boolean {
  return r.name !== r.baseName || r.memoName !== r.baseMemo;
}

function isWhDirty(r: Row): boolean {
  return (
    r.wh.q1 !== r.baseWh.q1 ||
    r.wh.p1 !== r.baseWh.p1 ||
    r.wh.q2 !== r.baseWh.q2 ||
    r.wh.p2 !== r.baseWh.p2
  );
}

function isPriceDirty(r: Row): boolean {
  return (
    r.variantId !== null &&
    (r.price !== r.basePrice ||
      r.comparePrice !== r.baseCompare ||
      r.isActive !== r.baseActive ||
      isWhDirty(r))
  );
}

function isDirty(r: Row): boolean {
  return isNameDirty(r) || isPriceDirty(r);
}

type Kind = "brand" | "category" | "active" | "price";

export default function BulkProductTable({
  items,
  brands,
  categories,
}: {
  items: BulkProductRow[];
  brands: Opt[];
  categories: Opt[];
}) {
  const router = useRouter();
  const submitLock = useRef(false);
  const [rows, setRows] = useState<Row[]>(() => items.map(toRow));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // একসাথে বদলের ফর্ম
  const [kind, setKind] = useState<Kind>("brand");
  const [brandId, setBrandId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [activeValue, setActiveValue] = useState<"on" | "off">("on");
  const [priceMode, setPriceMode] = useState<"percent" | "amount">("percent");
  const [direction, setDirection] = useState<"up" | "down">("up");
  const [priceValue, setPriceValue] = useState("");

  const dirtyCount = rows.filter(isDirty).length;
  const allSelected = rows.length > 0 && selected.size === rows.length;

  // সার্ভার থেকে নতুন ডাটা এলে (refresh-এর পর) টেবিল নতুন করে সাজাই
  useEffect(() => {
    setRows(items.map(toRow));
    setSelected(new Set());
  }, [items]);

  function update(id: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  }

  // পাইকারি ৪টা ঘরের একটা বদলানো
  function updateWh(id: string, key: keyof Wh, value: string) {
    setRows((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, wh: { ...r.wh, [key]: value } } : r
      )
    );
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)));
  }

  async function handleSave() {
    if (submitLock.current || dirtyCount === 0) return;
    submitLock.current = true;
    setSaving(true);
    setMessage(null);
    setErrors({});

    const changed = rows.filter(isDirty);
    const payload = changed.map((r) => ({
      productId: r.id,
      name: isNameDirty(r) ? r.name : null,
      memoName: isNameDirty(r) ? r.memoName : null,
      variantId: isPriceDirty(r) ? r.variantId : null,
      price: r.price,
      comparePrice: r.comparePrice,
      wholesaleQty1: r.wh.q1,
      wholesalePrice1: r.wh.p1,
      wholesaleQty2: r.wh.q2,
      wholesalePrice2: r.wh.p2,
      isActive: r.isActive,
    }));

    try {
      const result = await saveBulkProductsAction(payload);
      if (result.ok) {
        const savedIds = new Set(changed.map((r) => r.id));
        setRows((prev) =>
          prev.map((r) =>
            savedIds.has(r.id)
              ? {
                  ...r,
                  baseName: r.name,
                  baseMemo: r.memoName,
                  basePrice: r.price,
                  baseCompare: r.comparePrice,
                  baseWh: r.wh,
                  baseActive: r.isActive,
                }
              : r
          )
        );
        setMessage({ type: "ok", text: `✅ ${result.saved}টা প্রোডাক্ট সংরক্ষণ হয়েছে।` });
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

  async function handleApply() {
    if (submitLock.current || selected.size === 0) return;
    if (dirtyCount > 0) {
      setMessage({ type: "error", text: "আগে হলুদ সারির বদলগুলো সংরক্ষণ করুন, তারপর একসাথে বদল করুন।" });
      return;
    }

    let action: Record<string, unknown>;
    let label: string;
    if (kind === "brand") {
      if (!brandId) return setMessage({ type: "error", text: "ব্র্যান্ড বাছাই করুন।" });
      action = { type: "brand", brandId };
      label = "ব্র্যান্ড বদলাবেন";
    } else if (kind === "category") {
      if (!categoryId) return setMessage({ type: "error", text: "ক্যাটাগরি বাছাই করুন।" });
      action = { type: "category", categoryId };
      label = "ক্যাটাগরি বদলাবেন";
    } else if (kind === "active") {
      action = { type: "active", value: activeValue === "on" };
      label = activeValue === "on" ? "চালু করবেন" : "বন্ধ করবেন";
    } else {
      if (!priceValue.trim()) return setMessage({ type: "error", text: "সংখ্যা লিখুন।" });
      action = { type: "price", mode: priceMode, direction, value: priceValue };
      label = `দাম ${priceValue}${priceMode === "percent" ? "%" : " টাকা"} ${
        direction === "up" ? "বাড়াবেন" : "কমাবেন"
      }`;
    }

    if (!window.confirm(`${selected.size}টা প্রোডাক্টে ${label}?`)) return;

    submitLock.current = true;
    setSaving(true);
    setMessage(null);
    try {
      const result = await applyBulkProductAction({ ids: [...selected], action });
      if (result.ok) {
        const extra =
          result.skipped > 0 ? ` বাদ গেছে ${result.skipped}টা (${result.skipReason})।` : "";
        setMessage({ type: "ok", text: `✅ ${result.changed}টা বদলেছে।${extra}` });
        router.refresh();
      } else {
        setMessage({ type: "error", text: result.message });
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

      {selected.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm">
          <span className="font-medium">{selected.size}টা বাছাই করা</span>

          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as Kind)}
            className={selectClass}
          >
            <option value="brand">ব্র্যান্ড বদল</option>
            <option value="category">ক্যাটাগরি বদল</option>
            <option value="active">চালু / বন্ধ</option>
            <option value="price">দাম বাড়ানো / কমানো</option>
          </select>

          {kind === "brand" && (
            <select value={brandId} onChange={(e) => setBrandId(e.target.value)} className={selectClass}>
              <option value="">ব্র্যান্ড বাছাই করুন</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}

          {kind === "category" && (
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={selectClass}
            >
              <option value="">ক্যাটাগরি বাছাই করুন</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          {kind === "active" && (
            <select
              value={activeValue}
              onChange={(e) => setActiveValue(e.target.value as "on" | "off")}
              className={selectClass}
            >
              <option value="on">চালু করুন</option>
              <option value="off">বন্ধ করুন</option>
            </select>
          )}

          {kind === "price" && (
            <>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as "up" | "down")}
                className={selectClass}
              >
                <option value="up">বাড়ান</option>
                <option value="down">কমান</option>
              </select>
              <input
                type="text"
                inputMode="decimal"
                value={priceValue}
                maxLength={10}
                onChange={(e) => setPriceValue(e.target.value)}
                placeholder="সংখ্যা"
                className="w-24 rounded-md border border-gray-300 bg-white px-2 py-2 text-sm"
              />
              <select
                value={priceMode}
                onChange={(e) => setPriceMode(e.target.value as "percent" | "amount")}
                className={selectClass}
              >
                <option value="percent">%</option>
                <option value="amount">টাকা</option>
              </select>
            </>
          )}

          <button
            type="button"
            onClick={handleApply}
            disabled={saving}
            className="rounded-md bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:bg-gray-300"
          >
            প্রয়োগ করুন
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="text-gray-600 underline"
          >
            বাছাই বাতিল
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full min-w-[1400px] text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
            <tr>
              <th className="w-10 px-3 py-3">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="সব বাছাই"
                />
              </th>
              <th className="w-[35%] px-3 py-3 font-medium">Website নাম ও মেমো নাম</th>
              <th className="px-3 py-3 font-medium">ব্র্যান্ড / ক্যাটাগরি</th>
              <th className="px-3 py-3 font-medium">দাম (৳)</th>
              <th className="px-3 py-3 font-medium">কাটা দাম (৳)</th>
              <th className="px-3 py-3 font-medium">
                পাইকারি
                <span className="block text-xs font-normal text-gray-500">
                  পরিমাণ / দাম (৳)
                </span>
              </th>
              <th className="px-3 py-3 font-medium">স্টক</th>
              <th className="px-3 py-3 font-medium">চালু</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {rows.map((r) => {
              const dirty = isDirty(r);
              return (
                <tr key={r.id} className={dirty ? "bg-yellow-50" : undefined}>
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={selected.has(r.id)}
                      onChange={() => toggleOne(r.id)}
                      aria-label={`${r.baseName} বাছাই`}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-start gap-3">
                      {r.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={r.imageUrl}
                          alt=""
                          className="h-10 w-10 shrink-0 rounded border border-gray-200 object-cover"
                        />
                      ) : (
                        <div className="h-10 w-10 shrink-0 rounded border border-dashed border-gray-300" />
                      )}
                      <div className="flex-1 space-y-1">
                        <input
                          type="text"
                          value={r.name}
                          maxLength={150}
                          onChange={(e) => update(r.id, { name: e.target.value })}
                          aria-label="Website নাম"
                          placeholder="Website নাম"
                          className={nameClass}
                        />
                        <input
                          type="text"
                          value={r.memoName}
                          maxLength={80}
                          onChange={(e) => update(r.id, { memoName: e.target.value })}
                          aria-label="মেমো নাম"
                          placeholder="মেমো নাম (ছোট নাম)"
                          className={nameClass}
                        />
                        <Link
                          href={`/admin/products/${r.id}`}
                          className="text-xs text-blue-600 underline"
                        >
                          পুরো এডিট পেজ
                        </Link>
                      </div>
                    </div>
                    {errors[r.id] && <p className="mt-1 text-xs text-red-600">{errors[r.id]}</p>}
                  </td>
                  <td className="px-3 py-2 text-gray-600">
                    {r.brandName} / {r.categoryName}
                  </td>
                  {r.variantId === null ? (
                    <td colSpan={3} className="px-3 py-2 text-xs text-gray-500">
                      {r.variantCount}টা ভ্যারিয়ান্ট: দাম ও পাইকারি দাম এডিট পেজে বদলান
                    </td>
                  ) : (
                    <>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={r.price}
                          maxLength={11}
                          onChange={(e) => update(r.id, { price: e.target.value })}
                          className={inputClass}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={r.comparePrice}
                          maxLength={11}
                          onChange={(e) => update(r.id, { comparePrice: e.target.value })}
                          className={inputClass}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="grid w-44 grid-cols-2 gap-1">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={r.wh.q1}
                            maxLength={6}
                            placeholder="পরিমাণ ১"
                            aria-label="পাইকারি পরিমাণ ১"
                            onChange={(e) => updateWh(r.id, "q1", e.target.value)}
                            className={whClass}
                          />
                          <input
                            type="text"
                            inputMode="decimal"
                            value={r.wh.p1}
                            maxLength={11}
                            placeholder="দাম ১"
                            aria-label="পাইকারি দাম ১"
                            onChange={(e) => updateWh(r.id, "p1", e.target.value)}
                            className={whClass}
                          />
                          <input
                            type="text"
                            inputMode="numeric"
                            value={r.wh.q2}
                            maxLength={6}
                            placeholder="পরিমাণ ২"
                            aria-label="পাইকারি পরিমাণ ২"
                            onChange={(e) => updateWh(r.id, "q2", e.target.value)}
                            className={whClass}
                          />
                          <input
                            type="text"
                            inputMode="decimal"
                            value={r.wh.p2}
                            maxLength={11}
                            placeholder="দাম ২"
                            aria-label="পাইকারি দাম ২"
                            onChange={(e) => updateWh(r.id, "p2", e.target.value)}
                            className={whClass}
                          />
                        </div>
                      </td>
                    </>
                  )}
                  <td
                    className={r.totalStock <= 0 ? "px-3 py-2 font-medium text-red-600" : "px-3 py-2"}
                  >
                    {r.totalStock}
                  </td>
                  <td className="px-3 py-2">
                    {r.variantId === null ? (
                      <span className="text-xs text-gray-400">—</span>
                    ) : (
                      <input
                        type="checkbox"
                        checked={r.isActive}
                        onChange={(e) => update(r.id, { isActive: e.target.checked })}
                        aria-label={`${r.baseName} চালু`}
                      />
                    )}
                  </td>
                </tr>
              );
            })}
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
          {saving ? "অপেক্ষা করুন..." : `সংরক্ষণ করুন (${dirtyCount}টা বদল)`}
        </button>
        <p className="text-sm text-gray-500">
          হলুদ সারিগুলো বদলানো হয়েছে। পেজ বদলানোর আগে সংরক্ষণ করুন।
        </p>
      </div>

      <UnsavedGuard dirty={dirtyCount > 0} onSave={() => void handleSave()} />
    </div>
  );
}