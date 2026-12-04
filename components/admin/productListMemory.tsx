"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const KEY = "productListMemory";
const LIST = "/admin/products";
const LISTS = [LIST, "/admin/products/bulk"];

function read(): { url: string; href: string } | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

// সেভ বা বাতিলের পর কোন ঠিকানায় ফিরব
export function getProductListUrl(saved: boolean): string {
  const url = new URL(read()?.url ?? LIST, window.location.origin);
  if (saved) url.searchParams.set("saved", "1");
  else url.searchParams.delete("saved");
  return url.pathname + url.search;
}

export default function ProductListMemory() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== LIST) return;
    if (!LISTS.includes(pathname)) return;

    // কোনো প্রোডাক্টে ঢোকার আগে জায়গাটা মনে রাখা
    function remember(e: MouseEvent) {
      const link = (e.target as Element).closest("a");
      const href = link?.getAttribute("href") ?? "";
      if (!/^\/admin\/products\/(?!new$|bulk)[^/?]+$/.test(href)) return;
      try {
        sessionStorage.setItem(
          KEY,
          JSON.stringify({ url: pathname + window.location.search, href })
        );
      } catch {}
    }
    document.addEventListener("click", remember, true);

    // ফিরে এলে সেই প্রোডাক্টের কাছে স্ক্রল
    const timer = setTimeout(() => {
      const saved = read();
      if (!saved?.href) return;
      document
        .querySelector(`a[href="${CSS.escape(saved.href)}"]`)
        ?.scrollIntoView({ block: "center" });
      try {
        sessionStorage.removeItem(KEY);
      } catch {}
    }, 150);

    return () => {
      document.removeEventListener("click", remember, true);
      clearTimeout(timer);
    };
  }, [pathname]);

  return null;
}