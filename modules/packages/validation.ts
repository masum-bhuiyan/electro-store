import { isAllowedImageUrl } from "@/lib/images";
export const MAX_PACKAGE_LINES = 100;
const MAX_QTY = 100000;
const MAX_PRICE = 10000000;

export type PackageInput = {
  name: string;
  items: { variantId: string; quantity: number; unitPrice: number }[];
};

export type PackageCheck =
  | { ok: true; data: PackageInput }
  | { ok: false; message: string };

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ব্রাউজার থেকে আসা সবকিছু অবিশ্বাস্য ধরে যাচাই
export function validatePackage(payload: unknown): PackageCheck {
  const p = (payload ?? {}) as Record<string, unknown>;

  const name = typeof p.name === "string" ? p.name.trim() : "";
  if (name.length < 2 || name.length > 80) {
    return { ok: false, message: "প্যাকেজের নাম ২ থেকে ৮০ অক্ষরের মধ্যে দিন।" };
  }

  if (!Array.isArray(p.items) || p.items.length === 0) {
    return { ok: false, message: "প্যাকেজে অন্তত একটা পণ্য থাকতে হবে।" };
  }
  if (p.items.length > MAX_PACKAGE_LINES) {
    return {
      ok: false,
      message: `প্যাকেজে সর্বোচ্চ ${MAX_PACKAGE_LINES}টা পণ্য রাখা যায়।`,
    };
  }

  const seen = new Set<string>();
  const items: PackageInput["items"] = [];

  for (const raw of p.items) {
    const it = (raw ?? {}) as Record<string, unknown>;
    const variantId = typeof it.variantId === "string" ? it.variantId : "";
    const quantity = Number(it.quantity);
    const unitPrice = Number(it.unitPrice);

    if (!variantId || variantId.length > 50) {
      return { ok: false, message: "একটা পণ্য ঠিক নেই।" };
    }
    if (seen.has(variantId)) {
      return { ok: false, message: "একই পণ্য দুইবার আছে।" };
    }
    seen.add(variantId);

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY) {
      return { ok: false, message: "পরিমাণ ১ বা তার বেশি পূর্ণসংখ্যা হতে হবে।" };
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0 || unitPrice > MAX_PRICE) {
      return { ok: false, message: "প্রতিটা পণ্যের দাম ০-র বেশি হতে হবে।" };
    }

    items.push({ variantId, quantity, unitPrice: round2(unitPrice) });
  }

  return { ok: true, data: { name, items } };
}
export type PackageSettingsInput = {
  name: string;
  description: string | null;
  coverImage: string | null;
  minPercent: number;
  showOnWebsite: boolean;
  isActive: boolean;
};

export type PackageSettingsCheck =
  | { ok: true; data: PackageSettingsInput }
  | { ok: false; message: string };

// প্যাকেজের সেটিংস (নাম, বিবরণ, ছবি, ন্যূনতম শতাংশ, দেখানো, চালু) যাচাই
export function validatePackageSettings(payload: unknown): PackageSettingsCheck {
  const p = (payload ?? {}) as Record<string, unknown>;

  const name = typeof p.name === "string" ? p.name.trim() : "";
  if (name.length < 2 || name.length > 80) {
    return { ok: false, message: "প্যাকেজের নাম ২ থেকে ৮০ অক্ষরের মধ্যে দিন।" };
  }

  const descRaw = typeof p.description === "string" ? p.description.trim() : "";
  if (descRaw.length > 500) {
    return { ok: false, message: "বিবরণ ৫০০ অক্ষরের বেশি হতে পারবে না।" };
  }

  const cover = typeof p.coverImage === "string" ? p.coverImage.trim() : "";
  if (cover !== "" && (cover.length > 500 || !isAllowedImageUrl(cover))) {
    return { ok: false, message: "ছবির লিংক ঠিক নেই।" };
  }

  const minPercent = Number(p.minPercent);
  if (!Number.isInteger(minPercent) || minPercent < 1 || minPercent > 100) {
    return { ok: false, message: "ন্যূনতম শতাংশ ১ থেকে ১০০-র মধ্যে পূর্ণসংখ্যা দিন।" };
  }

  return {
    ok: true,
    data: {
      name,
      description: descRaw === "" ? null : descRaw,
      coverImage: cover === "" ? null : cover,
      minPercent,
      showOnWebsite: p.showOnWebsite === true,
      isActive: p.isActive === true,
    },
  };
}
export type PackageLinesInput = {
  items: PackageInput["items"];
};

export type PackageLinesCheck =
  | { ok: true; data: PackageLinesInput }
  | { ok: false; message: string };

// প্যাকেজের লাইন তালিকা যাচাই (নাম ছাড়া, বাকি নিয়ম একই)
export function validatePackageLines(payload: unknown): PackageLinesCheck {
  const p = (payload ?? {}) as Record<string, unknown>;
  const checked = validatePackage({ name: "ok", items: p.items });
  if (!checked.ok) return { ok: false, message: checked.message };
  return { ok: true, data: { items: checked.data.items } };
}