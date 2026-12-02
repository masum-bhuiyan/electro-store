import { cache } from "react";
import { prisma } from "@/lib/prisma";

// প্রধান ক্যাটাগরির আইডি -> তার সবচেয়ে নতুন চালু প্রোডাক্টের প্রথম ছবি
export const getCategoryImages = cache(
  async (): Promise<Record<string, string>> => {
    const products = await prisma.product.findMany({
      where: { isActive: true, images: { isEmpty: false } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 1000,
      select: {
        images: true,
        category: { select: { id: true, parentId: true } },
      },
    });

    const out: Record<string, string> = {};
    for (const p of products) {
      // সাব-ক্যাটাগরির প্রোডাক্ট তার প্রধান ক্যাটাগরির ছবি হয়
      const topId = p.category.parentId ?? p.category.id;
      if (!out[topId] && p.images[0]) out[topId] = p.images[0];
    }
    return out;
  }
);