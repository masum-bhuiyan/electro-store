// হোমপেজে কোন কোন ক্যাটাগরির সেকশন দেখাবে। বদলাতে শুধু এই তালিকা বদলান
export const HOME_CATEGORY_SECTIONS = [
  { title: "Microscopes & Optical Tools", slug: "microscopes-optical-tools" },
  { title: "Testing & Measuring Tools", slug: "testing-measuring-tools" },
  { title: "Repair Stations & Machines", slug: "repair-stations-machines" },
] as const;

export const BEST_SELLING_COUNT = 4;
export const SECTION_PRODUCT_COUNT = 4;
export const JUST_FOR_YOU_COUNT = 8;

// পরে বাংলা সংস্করণ আনলে এগুলো lib/messages.ts-এ যাবে
export const HOME_LABELS = {
  bestSelling: "Best Selling",
  justForYou: "Just For You",
  viewMore: "View More Products",
} as const;