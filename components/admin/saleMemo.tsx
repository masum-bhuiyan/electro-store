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

function taka(n: number): string {
  return `৳${(Math.round(n * 100) / 100).toLocaleString("en-US")}`;
}

export default function SaleMemo({ data }: { data: MemoData }) {
  const totalQty = data.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="text-[11px] leading-snug text-black">
      {/* হেডার A5-এ মানানোর জন্য ছোট করা */}
      <div style={{ zoom: 0.72 }}>
        <ShopHeader />
      </div>

      <div className="mt-2 flex justify-between gap-3 border-b border-black pb-2">
        <div className="min-w-0">
          <p>
            ক্রেতা: <span className="font-bold">{data.customerName ?? "Walk-in ক্রেতা"}</span>
          </p>
          {data.customerPhone && <p>মোবাইল: {data.customerPhone}</p>}
          {data.customerAddress && (
            <p className="break-words">ঠিকানা: {data.customerAddress}</p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p>
            মেমো নং:{" "}
            <span className="font-mono font-bold">{data.saleNumber ?? "কনফার্মের পর"}</span>
          </p>
          <p>{data.dateText}</p>
          {data.revised && <p className="font-bold">সংশোধিত</p>}
          {data.draft && <p className="font-bold">ড্রাফট (এখনো কনফার্ম হয়নি)</p>}
        </div>
      </div>

      <table className="mt-2 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-black">
            <th className="w-5 py-1 pr-1">#</th>
            <th className="py-1">পণ্য</th>
            <th className="py-1 pl-1 text-right">পরিমাণ</th>
            <th className="py-1 pl-2 text-right">দাম</th>
            <th className="py-1 pl-2 text-right">মোট</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((i, idx) => (
            <tr key={idx} className="break-inside-avoid border-b border-gray-300 align-top">
              <td className="py-1 pr-1">{idx + 1}</td>
              <td className="py-1">{i.name}</td>
              <td className="py-1 pl-1 text-right">{i.quantity}</td>
              <td className="whitespace-nowrap py-1 pl-2 text-right">{taka(i.unitPrice)}</td>
              <td className="whitespace-nowrap py-1 pl-2 text-right">
                {taka(i.quantity * i.unitPrice)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-2 flex break-inside-avoid items-start justify-between gap-3">
        <div className="min-w-0">
          <p>
            মোট পণ্য: {data.items.length}টি (পরিমাণ {totalQty})
          </p>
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

      {data.note && <p className="mt-2 whitespace-pre-line">নোট: {data.note}</p>}

      <div className="break-inside-avoid">
        <div className="flex justify-between pt-10">
          <span className="border-t border-black px-4 pt-0.5">ক্রেতার স্বাক্ষর</span>
          <span className="border-t border-black px-4 pt-0.5">বিক্রেতার স্বাক্ষর</span>
        </div>
        <div className="mt-3 text-center text-[10px]">
          <p className="font-medium">আমাদের উপর আস্থা রাখার জন্য ধন্যবাদ।</p>
          <p>কোনো সমস্যা হলে ফোন বা WhatsApp করুন: {SHOP_PHONE}</p>
          <p className="font-semibold tracking-wide">Original Tools. Honest Price.</p>
        </div>
      </div>
    </div>
  );
}