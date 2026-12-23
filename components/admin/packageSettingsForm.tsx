/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { updatePackageSettingsAction } from "@/app/(admin)/admin/(panel)/pos/packages/actions";
import ImageUploader from "@/components/admin/imageUploader";
import { imageUrl } from "@/lib/images";

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none";

export type PackageSettingsInitial = {
  name: string;
  description: string;
  coverImage: string;
  minPercent: number;
  showOnWebsite: boolean;
  isActive: boolean;
};

export default function PackageSettingsForm({
  id,
  initial,
}: {
  id: string;
  initial: PackageSettingsInitial;
}) {
  const router = useRouter();
  const submitLock = useRef(false);

  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [coverImage, setCoverImage] = useState(initial.coverImage);
  const [minPercent, setMinPercent] = useState(String(initial.minPercent));
  const [showOnWebsite, setShowOnWebsite] = useState(initial.showOnWebsite);
  const [isActive, setIsActive] = useState(initial.isActive);

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    if (submitLock.current) return;
    submitLock.current = true;
    setSaving(true);
    setMsg(null);
    try {
      const result = await updatePackageSettingsAction(id, {
        name,
        description,
        coverImage,
        minPercent,
        showOnWebsite,
        isActive,
      });
      if (result.ok) {
        setMsg({ ok: true, text: "সেভ হয়েছে।" });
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
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">
          প্যাকেজের নাম
        </span>
        <input
          type="text"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">
          বিবরণ (ওয়েবসাইটে দেখানো হবে, ঐচ্ছিক)
        </span>
        <textarea
          value={description}
          rows={3}
          maxLength={500}
          onChange={(e) => setDescription(e.target.value)}
          className={inputClass}
        />
      </label>

      <div>
        <span className="mb-1 block text-sm font-medium text-gray-700">
          কভার ছবি (ঐচ্ছিক)
        </span>
        {coverImage && (
          <img
            src={imageUrl(coverImage, 240)}
            alt="কভার ছবি"
            className="mb-2 h-32 w-32 rounded-md border border-gray-200 object-contain"
          />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <ImageUploader
            target="package"
            onUploaded={setCoverImage}
            label={coverImage ? "ছবি বদলান" : "ছবি আপলোড করুন"}
          />
          {coverImage && (
            <button
              type="button"
              onClick={() => setCoverImage("")}
              className="min-h-11 text-sm text-red-600 hover:underline"
            >
              ছবি সরান
            </button>
          )}
        </div>
        <span className="mt-1 block text-xs text-gray-500">
          ছবি না দিলে প্রথম পণ্যের ছবি দেখানো হবে। আপলোডের পর &quot;সেভ করুন&quot;
          চাপতে হবে।
        </span>
      </div>

      <label className="block max-w-xs">
        <span className="mb-1 block text-sm font-medium text-gray-700">
          ন্যূনতম শতাংশ (ওয়েবসাইটে)
        </span>
        <input
          type="text"
          inputMode="numeric"
          value={minPercent}
          onChange={(e) => setMinPercent(e.target.value)}
          className={inputClass}
        />
        <span className="mt-1 block text-xs text-gray-500">
          ক্রেতা পণ্য কমালে প্যাকেজের নিজের পণ্যের মোট এর নিচে নামলে প্যাকেজ দাম
          বাতিল হয়ে সাধারণ দাম ধরা হবে।
        </span>
      </label>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={showOnWebsite}
          onChange={(e) => setShowOnWebsite(e.target.checked)}
          className="h-4 w-4"
        />
        ওয়েবসাইটে কম্বো হিসেবে দেখানো হবে
      </label>

      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => setIsActive(e.target.checked)}
          className="h-4 w-4"
        />
        প্যাকেজ চালু (বন্ধ করলে POS সার্চে আসবে না)
      </label>

      {msg && (
        <p
          className={`rounded-md p-3 text-sm ${
            msg.ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
          }`}
        >
          {msg.text}
        </p>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="min-h-11 rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-gray-300"
      >
        {saving ? "সেভ হচ্ছে..." : "সেভ করুন"}
      </button>
    </div>
  );
}