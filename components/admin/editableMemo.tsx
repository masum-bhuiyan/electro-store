import ShopHeader from "@/components/admin/shopHeader";
import type { SaleVariantRow } from "@/modules/sales/search";

export type MemoLine = SaleVariantRow & { quantity: string; unitPrice: string };

function taka(n: number): string {
  return `৳${(Math.round(n * 100) / 100).toLocaleString("en-US")}`;
}

const boxClass =
  "rounded-md border border-gray-300 bg-white px-2 py-2 text-sm focus:border-blue-600 focus:outline-none";
const stepClass =
  "h-10 w-9 border border-gray-300 bg-gray-50 text-lg disabled:text-gray-300";

export default function EditableMemo({
  saleNumber,
  dateText,
  customerName,
  customerPhone,
  lines,
  lossIds,
  canViewCost,
  onStep,
  onChange,
  onRemove,
  children,
}: {
  saleNumber: string | null;
  dateText: string;
  customerName: string;
  customerPhone: string;
  lines: MemoLine[];
  lossIds: string[];
  canViewCost: boolean;
  onStep: (line: MemoLine, delta: number) => void;
  onChange: (id: string, patch: Partial<MemoLine>) => void;
  onRemove: (id: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-gray-300 bg-white p-4 shadow-sm sm:p-6">
      <div style={{ zoom: 0.75 }}>
        <ShopHeader />
      </div>

      <div className="mt-3 flex justify-between gap-3 border-b border-black pb-2 text-sm">
        <div>
          <p className="font-bold">{customerName}</p>
          {customerPhone && <p>{customerPhone}</p>}
        </div>
        <div className="text-right">
          <p className="font-mono font-bold">{saleNumber ?? "কনফার্মের পর নম্বর"}</p>
          <p>{dateText}</p>
        </div>
      </div>

      {lines.length === 0 && (
        <p className="py-8 text-center text-gray-500">
          উপরে পণ্য খুঁজুন বা স্ক্যান করুন, সরাসরি এখানে যোগ হবে।
        </p>
      )}

      {lines.map((l, idx) => {
        const qty = Number(l.quantity) || 0;
        const unit = Number(l.unitPrice) || 0;
        const isLoss = lossIds.includes(l.id);
        const lossAmount =
          canViewCost && l.costPrice !== null && unit < l.costPrice
            ? (l.costPrice - unit) * qty
            : null;

        return (
          <div key={l.id} className="border-b border-gray-200 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                <p className="text-sm font-medium">
                  {idx + 1}. {l.name}
                </p>
                <p className="text-xs text-gray-500">
                  স্টক {l.stock} · আসল দাম {taka(l.price)}
                </p>
              </div>

              <div className="flex">
                <button
                  type="button"
                  onClick={() => onStep(l, -1)}
                  disabled={qty <= 1}
                  aria-label="কমান"
                  className={`${stepClass} rounded-l-md`}
                >
                  −
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  value={l.quantity}
                  onChange={(e) => onChange(l.id, { quantity: e.target.value })}
                  aria-label="পরিমাণ"
                  className="h-10 w-12 border-y border-gray-300 text-center text-sm"
                />
                <button
                  type="button"
                  onClick={() => onStep(l, 1)}
                  disabled={qty >= l.stock}
                  aria-label="বাড়ান"
                  className={`${stepClass} rounded-r-md`}
                >
                  +
                </button>
              </div>

              <input
                type="text"
                inputMode="decimal"
                value={l.unitPrice}
                onChange={(e) => onChange(l.id, { unitPrice: e.target.value })}
                aria-label="দাম"
                className={`${boxClass} w-24 text-right`}
              />
              <p className="ml-auto w-20 text-right text-sm font-semibold">
                {taka(qty * unit)}
              </p>
              <button
                type="button"
                onClick={() => onRemove(l.id)}
                aria-label="বাদ দিন"
                className="h-10 w-9 text-lg text-red-600"
              >
                ✕
              </button>
            </div>

            {qty > l.stock && (
              <p className="text-xs text-red-600">স্টকে মাত্র {l.stock}টি আছে।</p>
            )}
            {isLoss && (
              <p className="text-xs font-medium text-red-600">
                {lossAmount !== null
                  ? `কেনা দামের চেয়ে ${taka(lossAmount)} কম, লোকসান হচ্ছে।`
                  : "এই দামে লোকসান হচ্ছে।"}
              </p>
            )}
          </div>
        );
      })}

      <div className="mt-4">{children}</div>
    </div>
  );
}