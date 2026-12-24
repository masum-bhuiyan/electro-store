"use client";

import { useEffect } from "react";
import { trackEvent, type PixelItem } from "@/lib/pixel";

export default function PixelView({
  items,
  value,
}: {
  items: PixelItem[];
  value: number;
}) {
  const key = items.map((i) => i.id).join("|");

  useEffect(() => {
    trackEvent("view", items, value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}