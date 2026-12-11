import PaidSeal from "@/components/admin/paidSeal";
import ShopHeader from "@/components/admin/shopHeader";
import { SHOP_PHONE } from "@/lib/site";

export type MemoData = {
  // কনফার্মের আগে null
  saleNumber: string | null;
  dateText: string;
  customerName: string | null;
  customerPhone: string | null;
  // মেমোতে দেখানো ঠিকানা (খালি হলে কিছু দেখাবে না)
  customerAddress: string | null;
  items: { name: string; quantity: number; unitPrice: number }[];
  itemsTotal: number;
  extraDiscount: number;
  total: number;
  paid: number;
  due: number;
  payMethodLabel: string;
  note: string | null;
  // সংশোধন করা বিক্রয় হলে true
  revised?: boolean;
  // ড্রাফট হলে true
  draft?: boolean;
};

// প্রতি পেজে সর্বোচ্চ সারি
const ROWS_PER_PAGE = 20;
// শেষ পেজে সারি এর বেশি হলে মোট/সই-অংশ আলাদা শেষ পেজে যায়
const MAX_ROWS_WITH_TOTALS = 15;

type MemoItem = MemoData["items"][number];

type MemoPage = {
  rows: MemoItem[];
  // এই পেজের প্রথম সারির আগে মোট কয়টা সারি গেছে (নম্বর চালু রাখতে)
  offset: number;
};

function taka(n: number): string {
  return `৳${(Math.round(n * 100) / 100).toLocaleString("en-US")}`;
}

// সারিগুলো ২০টা করে পেজে ভাগ করি
function splitPages(items: MemoItem[]): MemoPage[] {
  const pages: MemoPage[] = [];
  for (let i = 0; i < items.length; i += ROWS_PER_PAGE) {
    pages.push({ rows: items.slice(i, i + ROWS_PER_PAGE), offset: i });
  }
  if (pages.length === 0) pages.push({ rows: [], offset: 0 });

  // শেষ পেজে সারি বেশি হলে মোট-অংশের জন্য আলাদা শেষ পেজ
  const last = pages[pages.length - 1];
  if (last.rows.length > MAX_ROWS_WITH_TOTALS) {
    pages.push({ rows: [], offset: items.length });
  }
  return pages;
}

export default function SaleMemo({ data }: { data: MemoData }) {
  const totalQty = data.items.reduce((sum, i) => sum + i.quantity, 0);
  const pages = splitPages(data.items);

  return (
    <div className="text-[11px] leading-snug text-black">
      {pages.map((page, pageIndex) => {
        const isLast = pageIndex === pages.length - 1;

        return (
          <section
            key={pageIndex}
            className={
              isLast
                ? undefined
                : "mb-6 break-after-page border-b border-dashed border-gray-400 pb-6 print:mb-0 print:border-0 print:pb-0"
            }
          >
            {/* প্রতি পেজে একই হেডার (A5-এ মানানোর জন্য ছোট করা) */}
            <div style={{ zoom: 0.72 }}>
              <ShopHeader />
            </div>

            <div className="mt-2 flex justify-between gap-3 border-b border-black pb-2">
              <div className="min-w-0">
                <p>
                  ক্রেতা:{" "}
                  <span className="font-bold">
                    {data.customerName ?? "Walk-in ক্রেতা"}
                  </span>
                </p>
                {data.customerPhone && <p>মোবাইল: {data.customerPhone}</p>}
                {data.customerAddress && (
                  <p className="break-words">ঠিকানা: {data.customerAddress}</p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p>
                  মেমো নং:{" "}
                  <span className="font-mono font-bold">
                    {data.saleNumber ?? "কনফার্মের পর"}
                  </span>
                </p>
                <p>{data.dateText}</p>
                {pages.length > 1 && (
                  <p>
                    পেজ {pageIndex + 1}/{pages.length}
                  </p>
                )}
                {data.revised && <p className="font-bold">সংশোধিত</p>}
                {data.draft && (
                  <p className="font-bold">ড্রাফট (এখনো কনফার্ম হয়নি)</p>
                )}
              </div>
            </div>

            {page.rows.length > 0 && (
              <table className="mt-2 w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-black">
                    <th className="w-6 py-0.5 pr-1">#</th>
                    <th className="py-0.5">পণ্য</th>
                    <th className="py-0.5 pl-1 text-right">পরিমাণ</th>
                    <th className="py-0.5 pl-2 text-right">দাম</th>
                    <th className="py-0.5 pl-2 text-right">মোট</th>
                  </tr>
                </thead>
                <tbody>
                  {page.rows.map((i, idx) => (
                    <tr
                      key={page.offset + idx}
                      className="break-inside-avoid border-b border-gray-300 align-top"
                    >
                      <td className="py-0.5 pr-1">{page.offset + idx + 1}</td>
                      <td className="py-0.5">{i.name}</td>
                      <td className="py-0.5 pl-1 text-right">{i.quantity}</td>
                      <td className="whitespace-nowrap py-0.5 pl-2 text-right">
                        {taka(i.unitPrice)}
                      </td>
                      <td className="whitespace-nowrap py-0.5 pl-2 text-right">
                        {taka(i.quantity * i.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* সব পেজে: মোট পণ্য লাইন (পুরো মেমোর হিসাব) */}
            <p className="mt-2">
              মোট পণ্য: {data.items.length}টি (পরিমাণ {totalQty})
            </p>

            {/* শুধু শেষ পেজে: মোট, সিল, নোট, সই */}
            {isLast && (
              <>
                <div className="mt-2 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {!data.draft && data.due <= 0 && (
                      <div style={{ zoom: 0.65 }}>
                        <PaidSeal />
                      </div>
                    )}
                  </div>
                  <div className="w-48 shrink-0">
                    {data.extraDiscount > 0 && (
                      <>
                        <p className="flex justify-between">
                          <span>পণ্যের মোট</span>
                          <span>{taka(data.itemsTotal)}</span>
                        </p>
                        <p className="flex justify-between">
                          <span>অতিরিক্ত ছাড়</span>
                          <span>− {taka(data.extraDiscount)}</span>
                        </p>
                      </>
                    )}
                    <p className="flex justify-between text-[13px] font-bold">
                      <span>সর্বমোট</span>
                      <span>{taka(data.total)}</span>
                    </p>
                    <p className="flex justify-between">
                      <span>পরিশোধ ({data.payMethodLabel})</span>
                      <span>{taka(data.paid)}</span>
                    </p>
                    <p className="flex justify-between border-t border-black font-bold">
                      <span>বাকি</span>
                      <span>{taka(data.due)}</span>
                    </p>
                  </div>
                </div>

                {data.note && (
                  <p className="mt-2 whitespace-pre-line">নোট: {data.note}</p>
                )}

                <div className="flex justify-between pt-8">
                  <span className="border-t border-black px-4 pt-0.5">
                    ক্রেতার স্বাক্ষর
                  </span>
                  <span className="border-t border-black px-4 pt-0.5">
                    বিক্রেতার স্বাক্ষর
                  </span>
                </div>
              </>
            )}

            {/* সব পেজে: ধন্যবাদের ফুটার */}
            <div className="mt-3 text-center text-[10px]">
              <p className="font-medium">আমাদের উপর আস্থা রাখার জন্য ধন্যবাদ।</p>
              <p>কোনো সমস্যা হলে ফোন বা WhatsApp করুন: {SHOP_PHONE}</p>
              <p className="font-semibold tracking-wide">
                Original Tools. Honest Price.
              </p>
            </div>
          </section>
        );
      })}
    </div>
  );
}