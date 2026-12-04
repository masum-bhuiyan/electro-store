"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export default function UnsavedGuard({
  dirty,
  onSave,
  resolveHref,
}: {
  dirty: boolean;
  onSave: () => void;
  resolveHref?: (href: string) => string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;

    // ট্যাব বন্ধ বা রিফ্রেশ: ব্রাউজারের নিজের সতর্কবার্তা
    function beforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }

    // অ্যাডমিনের ভেতরের কোনো লিংকে ক্লিক
    function click(e: MouseEvent) {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const link = (e.target as Element).closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return;
      const url = new URL(link.href);
      if (url.origin !== window.location.origin) return;
      e.preventDefault();
      e.stopPropagation();
      setPending(url.pathname + url.search);
    }

    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);

  if (!pending) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
        <p className="text-lg font-bold">বদল সেভ করা হয়নি</p>
        <p className="mt-1 text-sm text-gray-600">
          সেভ না করে গেলে আপনার বদলগুলো হারিয়ে যাবে।
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              setPending(null);
              onSave();
            }}
            className="min-h-11 rounded-lg bg-blue-600 font-semibold text-white"
          >
            সেভ করুন
          </button>
          <button
            type="button"
            onClick={() => {
              const href = pending;
              setPending(null);
              router.push(resolveHref ? resolveHref(href) : href);
            }}
            className="min-h-11 rounded-lg border border-red-300 font-semibold text-red-600"
          >
            সেভ না করে যান
          </button>
          <button
            type="button"
            onClick={() => setPending(null)}
            className="min-h-11 rounded-lg border border-gray-300"
          >
            এই পেজে থাকুন
          </button>
        </div>
      </div>
    </div>
  );
}