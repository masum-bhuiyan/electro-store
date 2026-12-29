import { parseWholesale, type WholesaleData } from "@/lib/wholesale";
import { isAllowedImageUrl } from "@/lib/images";
export type VariantInput = WholesaleData & {
  id: string | null;
  // খালি (null) হলে নতুন ভ্যারিয়ান্টে সিস্টেম কোড বানাবে
  sku: string | null;
  barcode: string | null;
  color: string | null;
  storage: string | null;
  price: number;
  comparePrice: number | null;
  costPrice: number | null;
  // নতুন ভ্যারিয়ান্টের শুরুর স্টক
  stock: number;
  // বিদ্যমান ভ্যারিয়ান্টের স্টক বদলালে: আগে কত ছিল, এখন কত হবে
  stockChange: { from: number; to: number } | null;
};

export type ProductInput = {
  name: string;
  memoName: string | null;
  slug: string;
  description: string;
  model: string | null;
  categoryId: string;
  // খালি থাকলে সেভের সময় "Others" বসে
  brandId: string;
  warrantyMonths: number;
  isActive: boolean;
  isFeatured: boolean;
  images: string[];
  specs: Record<string, string>;
  variants: VariantInput[];
};

export type ProductErrors = Record<string, string>;

export type ProductValidation =
  | { ok: true; data: ProductInput }
  | { ok: false; errors: ProductErrors };

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU_PATTERN = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
const BLOCKED_SPEC_KEYS = ["__proto__", "constructor", "prototype"];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function isBlank(v: unknown): boolean {
  return v === null || v === undefined || (typeof v === "string" && v.trim() === "");
}

// সর্বোচ্চ ৮ অঙ্ক, দশমিকের পর সর্বোচ্চ ২ অঙ্ক। ভুল হলে null
function parseMoney(v: unknown): number | null {
  const s = typeof v === "number" ? String(v) : str(v);
  return /^\d{1,8}(\.\d{1,2})?$/.test(s) ? Number(s) : null;
}

// অঋণাত্মক পূর্ণসংখ্যা, max-এর বেশি হলে null
function parseInteger(v: unknown, max: number): number | null {
  const s = typeof v === "number" ? String(v) : str(v);
  if (!/^\d{1,7}$/.test(s)) return null;
  const n = Number(s);
  return n <= max ? n : null;
}

export function validateProduct(input: unknown): ProductValidation {
  const raw = isRecord(input) ? input : {};
  const errors: ProductErrors = {};

  const name = str(raw.name);
  if (name.length < 2 || name.length > 150) {
    errors.name = "নাম ২ থেকে ১৫০ অক্ষরের মধ্যে লিখুন";
  }
  const memoText = str(raw.memoName);
  if (memoText.length > 80) {
    errors.memoName = "মেমো নাম ৮০ অক্ষরের বেশি হতে পারবে না";
  }

  const slug = str(raw.slug).toLowerCase();
  if (slug.length < 2 || slug.length > 100 || !SLUG_PATTERN.test(slug)) {
    errors.slug =
      "slug-এ শুধু ছোট হাতের ইংরেজি অক্ষর, সংখ্যা ও মাঝে - চলবে (যেমন samsung-galaxy-a55)";
  }

  // বিবরণ ঐচ্ছিক, খালি থাকলে সমস্যা নেই
  const description = str(raw.description);
  if (description.length > 5000) {
    errors.description = "বিবরণ সর্বোচ্চ ৫০০০ অক্ষরের হতে পারে";
  }

  const modelText = str(raw.model);
  if (modelText.length > 80) {
    errors.model = "মডেল ৮০ অক্ষরের বেশি হতে পারবে না";
  }

  const categoryId = str(raw.categoryId);
  if (!categoryId || categoryId.length > 50) {
    errors.categoryId = "ক্যাটাগরি বাছাই করুন";
  }

  // ব্র্যান্ড ঐচ্ছিক
  const brandId = str(raw.brandId);
  if (brandId.length > 50) {
    errors.brandId = "ব্র্যান্ড ঠিক নেই";
  }

  const warrantyMonths = parseInteger(raw.warrantyMonths, 120);
  if (warrantyMonths === null) {
    errors.warrantyMonths = "০ থেকে ১২০ এর মধ্যে সংখ্যা দিন";
  }

  // ছবির লিংক
  const images: string[] = [];
  const rawImages = Array.isArray(raw.images) ? raw.images : [];
  if (rawImages.length > 8) {
    errors.images = "সর্বোচ্চ ৮টা ছবির লিংক দেওয়া যাবে";
  } else {
    for (const item of rawImages) {
      const url = str(item);
      if (!url) continue;
      if (!isAllowedImageUrl(url)) {
        errors.images =
          "শুধু Cloudinary-র ছবির লিংক চলবে (https://res.cloudinary.com/.../image/upload/... ধরনের)";
        break;
      }
      images.push(url);
    }
  }

  // স্পেসিফিকেশন
  const specs: Record<string, string> = {};
  const rawSpecs = Array.isArray(raw.specs) ? raw.specs : [];
  if (rawSpecs.length > 30) {
    errors.specs = "সর্বোচ্চ ৩০টা স্পেসিফিকেশন দেওয়া যাবে";
  } else {
    const seen = new Set<string>();
    for (const row of rawSpecs) {
      const r = isRecord(row) ? row : {};
      const key = str(r.key);
      const value = str(r.value);
      if (!key && !value) continue;

      const lower = key.toLowerCase();
      if (
        !key ||
        !value ||
        key.length > 40 ||
        value.length > 120 ||
        BLOCKED_SPEC_KEYS.includes(lower)
      ) {
        errors.specs =
          "প্রতিটা সারিতে নাম (সর্বোচ্চ ৪০) ও মান (সর্বোচ্চ ১২০) দুটোই লিখুন";
        break;
      }
      if (seen.has(lower)) {
        errors.specs = "একই নাম দুইবার দেওয়া যাবে না";
        break;
      }
      seen.add(lower);
      specs[key] = value;
    }
  }

  // ভ্যারিয়ান্ট
  const variants: VariantInput[] = [];
  const rawVariants = Array.isArray(raw.variants) ? raw.variants : [];
  if (rawVariants.length < 1 || rawVariants.length > 30) {
    errors.variants = "কমপক্ষে ১টা ও সর্বোচ্চ ৩০টা ভ্যারিয়ান্ট দিন";
  } else {
    const seenSku = new Set<string>();
    const seenBarcode = new Set<string>();

    rawVariants.forEach((row, i) => {
      const r = isRecord(row) ? row : {};
      const p = `variants.${i}.`;

      const idText = str(r.id);
      if (idText.length > 50) errors.variants = "ভ্যারিয়ান্টের তথ্যে সমস্যা আছে";
      const id = idText && idText.length <= 50 ? idText : null;

      // SKU ফাঁকা হলে null: নতুন ভ্যারিয়ান্টে সিস্টেম কোড বানাবে, বিদ্যমানের আগেরটাই থাকবে
      const skuText = str(r.sku).toUpperCase();
      const sku: string | null = skuText === "" ? null : skuText;
      if (sku !== null) {
        if (sku.length < 2 || sku.length > 40 || !SKU_PATTERN.test(sku)) {
          errors[p + "sku"] =
            "SKU-তে বড় হাতের ইংরেজি অক্ষর, সংখ্যা ও মাঝে - চলবে (যেমন A55-8-128-BLK)";
        } else if (seenSku.has(sku)) {
          errors[p + "sku"] = "এই SKU একই ফর্মে দুইবার আছে";
        } else {
          seenSku.add(sku);
        }
      }
      let barcode: string | null = null;
      const barcodeText = str(r.barcode);
      if (barcodeText) {
        if (barcodeText.length > 40 || !/^[A-Za-z0-9._-]+$/.test(barcodeText)) {
          errors[p + "barcode"] =
            "বারকোডে শুধু ইংরেজি অক্ষর, সংখ্যা, . _ - চলবে (সর্বোচ্চ ৪০)";
        } else if (seenBarcode.has(barcodeText)) {
          errors[p + "barcode"] = "এই বারকোড একই ফর্মে দুইবার আছে";
        } else {
          barcode = barcodeText;
          seenBarcode.add(barcodeText);
        }
      }

      const color = str(r.color);
      if (color.length > 30) errors[p + "color"] = "সর্বোচ্চ ৩০ অক্ষর";

      const storage = str(r.storage);
      if (storage.length > 30) errors[p + "storage"] = "সর্বোচ্চ ৩০ অক্ষর";

      // দাম ঐচ্ছিক: ফাঁকা হলে ০, আর পণ্য সাইটে বন্ধ থাকবে
      const priceBlank = isBlank(r.price);
      const price = priceBlank ? 0 : parseMoney(r.price);
      if (!priceBlank && (price === null || price <= 0)) {
        errors[p + "price"] = "সঠিক দাম দিন (দশমিকের পর সর্বোচ্চ ২ অঙ্ক)";
      }

      let comparePrice: number | null = null;
      if (!isBlank(r.comparePrice)) {
        comparePrice = parseMoney(r.comparePrice);
        if (comparePrice === null) {
          errors[p + "comparePrice"] = "সঠিক দাম দিন";
        } else if (priceBlank) {
          errors[p + "comparePrice"] = "কাটা দাম দিতে হলে আগে দাম দিন";
        } else if (price !== null && comparePrice <= price) {
          errors[p + "comparePrice"] = "কাটা দাম বর্তমান দামের চেয়ে বেশি হতে হবে";
        }
      }
      const wholesale = parseWholesale(price, r);
      for (const [field, message] of Object.entries(wholesale.errors)) {
        errors[p + field] = message;
      }

      let costPrice: number | null = null;
      if (!isBlank(r.costPrice)) {
        costPrice = parseMoney(r.costPrice);
        if (costPrice === null) errors[p + "costPrice"] = "সঠিক দাম দিন";
      }

      let stock = 0;
      let stockChange: VariantInput["stockChange"] = null;
      if (id === null) {
        const parsed = parseInteger(r.stock, 100000);
        if (parsed === null) {
          errors[p + "stock"] = "০ থেকে ১,০০,০০০ এর মধ্যে সংখ্যা দিন";
        } else {
          stock = parsed;
        }
      } else {
        const from = parseInteger(r.baseStock, 1000000);
        if (from !== null && str(r.stock) !== String(from)) {
          const to = parseInteger(r.stock, 1000000);
          if (to === null) {
            errors[p + "stock"] = "০ থেকে ১০,০০,০০০ এর মধ্যে সংখ্যা দিন";
          } else if (to !== from) {
            stockChange = { from, to };
          }
        }
      }

      variants.push({
        id,
        sku,
        barcode,
        color: color || null,
        storage: storage || null,
        price: price ?? 0,
        comparePrice,
        ...wholesale.data,
        costPrice,
        stock,
       stockChange,
      });
    });
  }

  if (Object.keys(errors).length > 0 || warrantyMonths === null) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      name,
      memoName: memoText || null,
      slug,
      description,
      model: modelText || null,
      categoryId,
      brandId,
      warrantyMonths,
      // দাম ছাড়া কোনো ভ্যারিয়ান্ট থাকলে সাইটে চালু হবে না
      isActive: raw.isActive === true && variants.every((v) => v.price > 0),
      isFeatured: raw.isFeatured === true,
      images,
      specs,
      variants,
    },
  };
}