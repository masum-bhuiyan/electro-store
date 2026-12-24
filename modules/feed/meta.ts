import { isAllowedImageUrl } from "@/lib/images";
import { prisma } from "@/lib/prisma";
import { SHOP_NAME, SITE_URL } from "@/lib/site";
import { variantLabel } from "@/lib/variant-label";

// XML-এ বিশেষ চিহ্ন নিরাপদ করা, আর অচল অক্ষর বাদ
function esc(text: string): string {
  return text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Meta শুধু JPG/PNG নেয়, তাই Cloudinary থেকে JPG চাই
function jpgUrl(src: string): string {
  return src.replace("/image/upload/", "/image/upload/f_jpg,q_auto,w_1200,c_limit/");
}

function tag(name: string, value: string): string {
  return `      <g:${name}>${esc(value)}</g:${name}>`;
}

export async function buildMetaFeed(): Promise<string> {
  const variants = await prisma.productVariant.findMany({
    where: { product: { isActive: true }, price: { gt: 0 } },
    include: { product: { include: { brand: true } } },
    orderBy: { sku: "asc" },
  });

  const items: string[] = [];

  for (const v of variants) {
    const p = v.product;
    const image = p.images.find((src) => isAllowedImageUrl(src));
    if (!image) continue;

    const label = variantLabel(v);
    const title = (label ? `${p.name} (${label})` : p.name).slice(0, 200);
    const description = (p.description?.trim() || p.name).slice(0, 5000);
    const brand = p.brand.name === "Others" ? SHOP_NAME : p.brand.name;

    const price = Number(v.price);
    const compare = v.comparePrice ? Number(v.comparePrice) : 0;
    const onSale = compare > price;

    items.push(
      [
        "    <item>",
        tag("id", v.id),
        tag("item_group_id", p.id),
        tag("title", title),
        tag("description", description),
        tag("availability", "in stock"),
        tag("condition", "new"),
        tag("price", `${(onSale ? compare : price).toFixed(2)} BDT`),
        ...(onSale ? [tag("sale_price", `${price.toFixed(2)} BDT`)] : []),
        tag("link", `${SITE_URL}/products/${p.slug}`),
        tag("image_link", jpgUrl(image)),
        tag("brand", brand),
        "    </item>",
      ].join("\n")
    );
  }

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "  <channel>",
    `    <title>${esc(SHOP_NAME)}</title>`,
    `    <link>${esc(SITE_URL)}</link>`,
    `    <description>${esc(SHOP_NAME)} products</description>`,
    ...items,
    "  </channel>",
    "</rss>",
  ].join("\n");
}