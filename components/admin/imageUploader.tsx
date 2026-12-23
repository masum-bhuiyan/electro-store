"use client";

import { useRef, useState } from "react";
import { getUploadSignatureAction } from "@/app/(admin)/admin/(panel)/uploads/actions";
import { isAllowedImageUrl } from "@/lib/images";

type Props = {
    target: "blog" | "product" | "package";
  onUploaded: (url: string) => void;
  multiple?: boolean;
  label?: string;
};

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function ImageUploader({ target, onUploaded, multiple = false, label = "ছবি আপলোড করুন" }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0 || busyRef.current) return;
    const list = Array.from(files);

    for (const f of list) {
      if (!TYPES.includes(f.type)) return setError("শুধু JPG, PNG বা WebP ছবি দিন।");
      if (f.size > MAX_BYTES) return setError("ছবি ৫ MB-এর বেশি হতে পারবে না।");
    }

    busyRef.current = true;
    setBusy(true);
    setError("");

    try {
      const sig = await getUploadSignatureAction(target);
      if (!sig.ok) throw new Error(sig.error);
      const s = sig.data;

      for (const file of list) {
        const form = new FormData();
        form.append("file", file);
        form.append("api_key", s.apiKey);
        form.append("timestamp", s.timestamp);
        form.append("signature", s.signature);
        form.append("folder", s.folder);
        form.append("allowed_formats", s.allowedFormats);

        const res = await fetch(`https://api.cloudinary.com/v1_1/${s.cloudName}/image/upload`, {
          method: "POST",
          body: form,
        });
        const data = (await res.json()) as { secure_url?: string; error?: { message?: string } };
        if (!res.ok || !data.secure_url) throw new Error(data.error?.message ?? "আপলোড হয়নি।");
        if (!isAllowedImageUrl(data.secure_url)) throw new Error("ছবির লিংক মেলেনি।");
        onUploaded(data.secure_url);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "আপলোড হয়নি।");
    } finally {
      busyRef.current = false;
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="min-h-11 rounded-lg border border-brand-blue px-4 text-sm font-medium text-brand-blue disabled:opacity-50"
      >
        {busy ? "আপলোড হচ্ছে..." : label}
      </button>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}