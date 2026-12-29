"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  createProductAction,
  updateProductAction,
} from "@/app/(admin)/admin/(panel)/products/actions";
import type {
  AdminProductDetail,
  CatalogOptions,
} from "@/modules/products/admin";
import ImageUploader from "@/components/admin/imageUploader";
import { getProductListUrl } from "@/components/admin/productListMemory";
import UnsavedGuard from "@/components/admin/unsavedGuard";

type FormState = {
  name: string;
  memoName: string;
  slug: string;
  description: string;
  model: string;
  categoryId: string;
  brandId: string;
  warrantyMonths: string;
  isActive: boolean;
  isFeatured: boolean;
  imagesText: string;
};

type VariantRow = {
  key: string;
  id: string | null;
  sku: string;
  barcode: string;
  color: string;
  storage: string;
  price: string;
  comparePrice: string;
  costPrice: string;
  wholesaleQty1: string;
  wholesalePrice1: string;
  wholesaleQty2: string;
  wholesalePrice2: string;
  stock: string;
  currentStock: number | null;
};

type VariantTextField =
  | "sku"
  | "barcode"
  | "color"
  | "storage"
  | "price"
  | "comparePrice"
  | "wholesaleQty1"
  | "wholesalePrice1"
  | "wholesaleQty2"
  | "wholesalePrice2"
  | "costPrice"
  | "stock";

type SpecRow = { key: string; name: string; value: string };

const inputClass =
  "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

function emptyVariant(key: string): VariantRow {
  return {
    key,
    id: null,
    sku: "",
    barcode: "",
    color: "",
    storage: "",
    price: "",
    comparePrice: "",
    costPrice: "",
    wholesaleQty1: "",
    wholesalePrice1: "",
    wholesaleQty2: "",
    wholesalePrice2: "",
    stock: "0",
    currentStock: null,
  };
}

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      {children}
      {hint && !error && (
        <span className="mt-1 block text-xs text-gray-500">{hint}</span>
      )}
      {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
    </label>
  );
}

type Props = {
  mode: "create" | "edit";
  options: CatalogOptions;
  initial?: AdminProductDetail;
  // false হলে কেনা দামের ঘর দেখানো হয় না
  canViewCost: boolean;
  canEditStock?: boolean;
};

export default function ProductForm({
  mode,
  options,
  initial,
  canViewCost,
  canEditStock = false,
}: Props) {
  const router = useRouter();
  const keyCounter = useRef(1000);
  const submitLock = useRef(false);

  function nextKey(): string {
    keyCounter.current += 1;
    return `n${keyCounter.current}`;
  }

  const [form, setForm] = useState<FormState>({
    name: initial?.name ?? "",
    memoName: initial?.memoName ?? "",
    slug: initial?.slug ?? "",
    description: initial?.description ?? "",
    model: initial?.model ?? "",
    categoryId: initial?.categoryId ?? "",
    brandId: initial?.brandId ?? "",
    warrantyMonths: String(initial?.warrantyMonths ?? 0),
    isActive: initial?.isActive ?? true,
    isFeatured: initial?.isFeatured ?? false,
    imagesText: (initial?.images ?? []).join("\n"),
  });

  // নতুন প্রোডাক্টে নাম থেকে slug নিজে বসবে, হাতে বদলালে আর বসবে না
  const [slugTouched, setSlugTouched] = useState(mode === "edit");

  const [variants, setVariants] = useState<VariantRow[]>(() =>
    initial
      ? initial.variants.map((v) => ({
          key: v.id,
          id: v.id,
          sku: v.sku,
          barcode: v.barcode ?? "",
          color: v.color ?? "",
          storage: v.storage ?? "",
          price: String(v.price),
          comparePrice: v.comparePrice === null ? "" : String(v.comparePrice),
          costPrice: v.costPrice === null ? "" : String(v.costPrice),
          wholesaleQty1: String(v.wholesaleQty1 ?? ""),
          wholesalePrice1: String(v.wholesalePrice1 ?? ""),
          wholesaleQty2: String(v.wholesaleQty2 ?? ""),
          wholesalePrice2: String(v.wholesalePrice2 ?? ""),
          stock: String(v.stock),
          currentStock: v.stock,
        }))
      : [emptyVariant("n1")]
  );

  const [specs, setSpecs] = useState<SpecRow[]>(() =>
    (initial?.specs ?? []).map((s, i) => ({
      key: `s${i}`,
      name: s.key,
      value: s.value,
    }))
  );

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleNameChange(value: string) {
    setForm((prev) => ({
      ...prev,
      name: value,
      slug: slugTouched ? prev.slug : slugify(value),
    }));
  }

  function setVariantField(key: string, field: VariantTextField, value: string) {
    setVariants((prev) =>
      prev.map((v) => (v.key === key ? { ...v, [field]: value } : v))
    );
  }

  function addVariant() {
    setVariants((prev) =>
      prev.length >= 30 ? prev : [...prev, emptyVariant(nextKey())]
    );
  }

  // শুধু নতুন (এখনো সেভ না হওয়া) সারি মুছা যায়
  function removeVariant(key: string) {
    setVariants((prev) =>
      prev.length <= 1 ? prev : prev.filter((v) => v.key !== key || v.id !== null)
    );
  }

  function setSpecField(key: string, field: "name" | "value", value: string) {
    setSpecs((prev) =>
      prev.map((s) => (s.key === key ? { ...s, [field]: value } : s))
    );
  }

  function addSpec() {
    setSpecs((prev) =>
      prev.length >= 30 ? prev : [...prev, { key: nextKey(), name: "", value: "" }]
    );
  }

  function removeSpec(key: string) {
    setSpecs((prev) => prev.filter((s) => s.key !== key));
  }
    const MAX_IMAGES = 8;

  // আপলোড হওয়া ছবির লিংক তালিকার শেষে জোড়া হয়
  function addUploadedImage(url: string) {
    setForm((prev) => {
      const lines = prev.imagesText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      if (lines.length >= MAX_IMAGES || lines.includes(url)) return prev;
      return { ...prev, imagesText: [...lines, url].join("\n") };
    });
  }

  // তালিকা থেকে একটা ছবি সরানো
  function removeImage(url: string) {
    setForm((prev) => ({
      ...prev,
      imagesText: prev.imagesText
        .split("\n")
        .map((s) => s.trim())
        .filter((s) => s && s !== url)
        .join("\n"),
    }));
  }

  // প্রথম ছবিটাই মূল ছবি: বেছে নিলে সেটা সবার আগে আসে
  function makeFirstImage(url: string) {
    setForm((prev) => {
      const lines = prev.imagesText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      return {
        ...prev,
        imagesText: [url, ...lines.filter((s) => s !== url)].join("\n"),
      };
    });
  }

  const imageList = form.imagesText
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  const formRef = useRef<HTMLFormElement>(null);
  const snapshot = JSON.stringify([form, variants, specs]);
  const [savedSnapshot] = useState(snapshot);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitLock.current) return;

    submitLock.current = true;
    setSaving(true);
    setFormError(null);
    setErrors({});

    const payload = {
      name: form.name,
      memoName: form.memoName,     
      slug: form.slug,
      description: form.description,
      model: form.model,
      categoryId: form.categoryId,
      brandId: form.brandId,
      warrantyMonths: form.warrantyMonths,
      isActive: form.isActive,
      isFeatured: form.isFeatured,
      images: form.imagesText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      specs: specs.map((s) => ({ key: s.name, value: s.value })),
      variants: variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        barcode: v.barcode,
        color: v.color,
        storage: v.storage,
        price: v.price,
        comparePrice: v.comparePrice,
        costPrice: v.costPrice,
        wholesaleQty1: v.wholesaleQty1,
        wholesalePrice1: v.wholesalePrice1,
        wholesaleQty2: v.wholesaleQty2,
        wholesalePrice2: v.wholesalePrice2,
        stock: v.stock,
        baseStock: v.currentStock,
      })),
    };

    let navigated = false;
    try {
      const result =
        mode === "create"
          ? await createProductAction(payload)
          : await updateProductAction(initial?.id, payload);

      if (result.ok) {
        // সফল হলে তালা খুলি না, যাতে পেজ বদলানোর ফাঁকে দ্বিতীয়বার সেভ না হয়
        navigated = true;
                router.push(
          mode === "edit" ? getProductListUrl(true) : "/admin/products?saved=1"
        );
        return;
      }

      setFormError(result.message);
      if (result.errors) setErrors(result.errors);
    } catch {
      setFormError("সংযোগে সমস্যা হয়েছে। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    } finally {
      if (!navigated) {
        submitLock.current = false;
        setSaving(false);
      }
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-8">
      <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="text-lg font-bold">মূল তথ্য</h2>

        <Field label="প্রোডাক্টের নাম" error={errors.name}>
          <input
            type="text"
            value={form.name}
            maxLength={150}
            onChange={(e) => handleNameChange(e.target.value)}
            className={inputClass}
          />
        </Field>
                <Field
          label="মেমো নাম (ছোট নাম, ঐচ্ছিক)"
          error={errors.memoName}
          hint="অ্যাডমিন, POS ও মেমোতে দেখাবে। খালি রাখলে উপরের নামই দেখাবে।"
        >
          <input
            type="text"
            value={form.memoName}
            maxLength={80}
            onChange={(e) => setField("memoName", e.target.value)}
            className={inputClass}
          />
        </Field>

        <Field
          label="slug (ঠিকানার অংশ)"
          error={errors.slug}
          hint={
            mode === "edit"
              ? "সাবধান: slug বদলালে পুরোনো লিংক আর কাজ করবে না।"
              : "যেমন: samsung-galaxy-a55 (শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও -)"
          }
        >
          <input
            type="text"
            value={form.slug}
            maxLength={100}
            onChange={(e) => {
              setSlugTouched(true);
              setField("slug", e.target.value);
            }}
            className={`${inputClass} font-mono`}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ক্যাটাগরি" error={errors.categoryId}>
            <select
              value={form.categoryId}
              onChange={(e) => setField("categoryId", e.target.value)}
              className={inputClass}
            >
              <option value="">বাছাই করুন</option>
              {options.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="ব্র্যান্ড (ঐচ্ছিক)" error={errors.brandId} hint="না বাছলে Others হবে">
            <select
              value={form.brandId}
              onChange={(e) => setField("brandId", e.target.value)}
              className={inputClass}
            >
              <option value="">বাছাই করুন</option>
              {options.brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="মডেল (ঐচ্ছিক)" error={errors.model}>
            <input
              type="text"
              value={form.model}
              maxLength={80}
              onChange={(e) => setField("model", e.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label="ওয়ারেন্টি (মাস)" error={errors.warrantyMonths}>
            <input
              type="text"
              inputMode="numeric"
              value={form.warrantyMonths}
              maxLength={3}
              onChange={(e) => setField("warrantyMonths", e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="বিবরণ (ঐচ্ছিক)" error={errors.description}>
          <textarea
            value={form.description}
            maxLength={5000}
            rows={5}
            onChange={(e) => setField("description", e.target.value)}
            className={inputClass}
          />
        </Field>

        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setField("isActive", e.target.checked)}
            />
            সাইটে চালু (ক্রেতারা দেখতে ও কিনতে পারবে)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setField("isFeatured", e.target.checked)}
            />
            বিশেষ প্রোডাক্ট (featured)
          </label>
        </div>
      </section>

      <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
        <div>
          <h2 className="text-lg font-bold">ভ্যারিয়ান্ট (রঙ, স্টোরেজ, দাম)</h2>
          {errors.variants && (
            <p className="mt-1 text-sm text-red-600">{errors.variants}</p>
          )}
        </div>

        {variants.map((v, i) => (
          <div
            key={v.key}
            className="space-y-3 rounded-md border border-gray-200 bg-gray-50 p-4"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">ভ্যারিয়ান্ট {i + 1}</p>
              {v.id === null && variants.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeVariant(v.key)}
                  className="text-sm text-gray-500 hover:text-red-600"
                >
                  মুছুন
                </button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field
                label="SKU (ঐচ্ছিক)"
                error={errors[`variants.${i}.sku`]}
                hint={
                  v.id === null
                    ? "খালি রাখলে সিস্টেম নিজে কোড বানাবে (BT-...)"
                    : "খালি রাখলে আগের SKU থাকবে"
                }
              >
                <input
                  type="text"
                  value={v.sku}
                  maxLength={40}
                  onChange={(e) => setVariantField(v.key, "sku", e.target.value)}
                  className={`${inputClass} font-mono uppercase`}
                />
              </Field>
              <Field label="রঙ (ঐচ্ছিক)" error={errors[`variants.${i}.color`]}>
                <input
                  type="text"
                  value={v.color}
                  maxLength={30}
                  onChange={(e) => setVariantField(v.key, "color", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label="স্টোরেজ (ঐচ্ছিক)" error={errors[`variants.${i}.storage`]}>
                <input
                  type="text"
                  value={v.storage}
                  maxLength={30}
                  placeholder="8GB/128GB"
                  onChange={(e) => setVariantField(v.key, "storage", e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
                        <Field
              label="বারকোড (ঐচ্ছিক)"
              error={errors[`variants.${i}.barcode`]}
              hint="প্যাকেটের ছাপা বারকোড। ঘরে ক্লিক করে স্ক্যানার দিয়ে স্ক্যান করুন।"
            >
              <input
                type="text"
                value={v.barcode}
                maxLength={40}
                onChange={(e) => setVariantField(v.key, "barcode", e.target.value)}
                onKeyDown={(e) => {
                  // স্ক্যানার শেষে Enter পাঠায়, ফর্ম যেন সেভ হয়ে না যায়
                  if (e.key === "Enter") e.preventDefault();
                }}
                className={`${inputClass} font-mono`}
              />
            </Field>

            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="দাম (৳, ঐচ্ছিক)" error={errors[`variants.${i}.price`]} hint="ফাঁকা রাখলে পণ্য সাইটে দেখাবে না">
                <input
                  type="text"
                  inputMode="decimal"
                  value={v.price}
                  maxLength={11}
                  onChange={(e) => setVariantField(v.key, "price", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field
                label="কাটা দাম (ঐচ্ছিক)"
                error={errors[`variants.${i}.comparePrice`]}
              >
                <input
                  type="text"
                  inputMode="decimal"
                  value={v.comparePrice}
                  maxLength={11}
                  onChange={(e) =>
                    setVariantField(v.key, "comparePrice", e.target.value)
                  }
                  className={inputClass}
                />
              </Field>
              {canViewCost && (
                <Field
                  label="ক্রয় মূল্য (ঐচ্ছিক)"
                  error={errors[`variants.${i}.costPrice`]}
                >
                  <input
                    type="text"
                    inputMode="decimal"
                    value={v.costPrice}
                    maxLength={11}
                    onChange={(e) =>
                      setVariantField(v.key, "costPrice", e.target.value)
                    }
                    className={inputClass}
                  />
                </Field>
              )}

              {v.id === null || canEditStock ? (
                <Field
                  label={v.id === null ? "শুরুর স্টক" : "স্টক"}
                  error={errors[`variants.${i}.stock`]}
                  hint={v.id === null ? undefined : "এখন মোট যত আছে সেটা লিখুন"}
                >
                  <input
                    type="text"
                    inputMode="numeric"
                    value={v.stock}
                    maxLength={7}
                    onChange={(e) => setVariantField(v.key, "stock", e.target.value)}
                    className={inputClass}
                  />
                </Field>
              ) : (
                <div>
                  <span className="mb-1 block text-sm font-medium text-gray-700">
                    বর্তমান স্টক
                  </span>
                  <p className="rounded-md border border-gray-200 bg-white px-3 py-2 text-sm">
                    {v.currentStock}
                  </p>
                  <Link
                    href={`/admin/stock/${v.id}`}
                    className="mt-1 block text-xs text-blue-600 underline"
                  >
                    স্টক বদলান
                  </Link>
                </div>
              )}
            </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(
                [
                  ["wholesaleQty1", "পাইকারি পরিমাণ ১"],
                  ["wholesalePrice1", "পাইকারি দাম ১ (৳)"],
                  ["wholesaleQty2", "পাইকারি পরিমাণ ২"],
                  ["wholesalePrice2", "পাইকারি দাম ২ (৳)"],
                ] as const
              ).map(([field, label]) => (
                <Field key={field} label={label} error={errors[`variants.${i}.${field}`]}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={v[field]}
                    maxLength={11}
                    onChange={(e) => setVariantField(v.key, field, e.target.value)}
                    className={inputClass}
                  />
                </Field>
              ))}
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={addVariant}
          className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50"
        >
          + ভ্যারিয়ান্ট যোগ করুন
        </button>
      </section>

      <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
        <div>
          <h2 className="text-lg font-bold">স্পেসিফিকেশন (ঐচ্ছিক)</h2>
          {errors.specs && <p className="mt-1 text-sm text-red-600">{errors.specs}</p>}
        </div>

        {specs.map((s) => (
          <div key={s.key} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={s.name}
              maxLength={40}
              placeholder="নাম (যেমন battery)"
              onChange={(e) => setSpecField(s.key, "name", e.target.value)}
              className={`${inputClass} sm:w-1/3`}
            />
            <input
              type="text"
              value={s.value}
              maxLength={120}
              placeholder="মান (যেমন 5000mAh)"
              onChange={(e) => setSpecField(s.key, "value", e.target.value)}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => removeSpec(s.key)}
              className="shrink-0 text-sm text-gray-500 hover:text-red-600"
            >
              মুছুন
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={addSpec}
          className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50"
        >
          + সারি যোগ করুন
        </button>
      </section>

      <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="text-lg font-bold">ছবি (ঐচ্ছিক)</h2>

        <div className="space-y-2">
          <ImageUploader
            target="product"
            multiple
            label="ছবি আপলোড করুন"
            onUploaded={addUploadedImage}
          />
          <p className="text-xs text-gray-500">
            সর্বোচ্চ {MAX_IMAGES}টা ছবি। প্রথম ছবিটাই তালিকা ও শেয়ারে দেখাবে।
          </p>
          {errors.images && (
            <p className="text-sm text-red-600">{errors.images}</p>
          )}
        </div>

        {imageList.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {imageList.map((url, idx) => (
              <div
                key={url}
                className="space-y-1 rounded-md border border-gray-200 p-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`ছবি ${idx + 1}`}
                  className="h-28 w-full rounded object-cover"
                />
                <div className="flex items-center justify-between text-xs">
                  {idx === 0 ? (
                    <span className="font-medium text-green-700">মূল ছবি</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => makeFirstImage(url)}
                      className="text-blue-600 underline"
                    >
                      মূল করুন
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeImage(url)}
                    className="text-gray-500 hover:text-red-600"
                  >
                    সরান
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <Field
          label="লিংক (প্রতি লাইনে একটা https:// লিংক)"
          hint="চাইলে অন্য Cloudinary লিংক হাতে বসাতে পারেন।"
        >
          <textarea
            value={form.imagesText}
            rows={3}
            onChange={(e) => setField("imagesText", e.target.value)}
            className={`${inputClass} font-mono`}
          />
        </Field>
      </section>

      {formError && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{formError}</p>
      )}

             <div className="sticky bottom-0 z-20 -mx-4 -mb-5 flex flex-wrap items-center gap-4 border-t border-gray-200 bg-white px-4 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.08)] lg:-mx-8 lg:-mb-5 lg:px-8">
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
        >
          {saving ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
        </button>
        <Link
          href="/admin/products"
          onClick={(e) => {
            e.preventDefault();
            router.push(getProductListUrl(false));
          }}
          className="text-sm text-gray-500 underline"
        >
          বাতিল
        </Link>
        {mode === "edit" && initial && (
          <a
            href={`/products/${initial.slug}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-blue-600 underline"
          >
            সাইটে দেখুন
          </a>
        )}
      </div>
            <UnsavedGuard
        dirty={snapshot !== savedSnapshot}
        onSave={() => formRef.current?.requestSubmit()}
        resolveHref={(href) =>
          href === "/admin/products" ? getProductListUrl(false) : href
        }
      />
    </form>
  );
}