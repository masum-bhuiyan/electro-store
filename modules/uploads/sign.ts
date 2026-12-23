import { createHash } from "node:crypto";
export type UploadTarget = "blog" | "product" | "package";

export type UploadSignature = {
  cloudName: string;
  apiKey: string;
  timestamp: string;
  signature: string;
  folder: string;
  allowedFormats: string;
};

const FOLDERS: Record<UploadTarget, string> = {
  blog: "bhuiyantools/blog",
  product: "bhuiyantools/products",
    package: "bhuiyantools/packages",
};

const ALLOWED_FORMATS = "jpg,png,webp";

export function signUpload(target: UploadTarget): UploadSignature {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("সার্ভারে Cloudinary-র সেটিং নেই।");
  }

  const folder = FOLDERS[target];
  const timestamp = String(Math.floor(Date.now() / 1000));
  // সইয়ের প্যারামিটার বর্ণানুক্রমে সাজাতে হয়
  const toSign = `allowed_formats=${ALLOWED_FORMATS}&folder=${folder}&timestamp=${timestamp}`;
  const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");

  return { cloudName, apiKey, timestamp, signature, folder, allowedFormats: ALLOWED_FORMATS };
}