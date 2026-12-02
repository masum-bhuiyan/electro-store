"use client";

import { useState } from "react";
import { getCustomerHistoryAction } from "@/app/(admin)/admin/(panel)/pos/actions";
import { formatPrice } from "@/lib/format";
import type { CustomerHistory } from "@/modules/sales/customerHistory";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
}

export default function CustomerHistoryButton({
  customerId,
  customerName,
}: {
  customerId: string;
  customerName: string;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CustomerHistory | null>(null);
  const [term, setTerm] = useState("");

  async function show() {
    setOpen(true);
    setLoading(true);
    setData(null);
    setTerm("");
    try {
      setData(await getCustomerHistoryAction(customerId));
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  const query = term.trim().toLowerCase();
  const bills = (data?.bills ?? [])
    .map((bill) => ({
      ...bill,
      lines: query
        ? bill.lines.filter((l) => l.name.toLowerCase().includes(query))
        : bill.lines,
    }))
    .filter((bill) => bill.lines.length > 0);

  return (
    <>
      <button
        type="button"
        onClick={show}
        className="min-h-11 rounded-lg border-2 border-blue-600 px-4 font-semibold text-blue-600"
      >
        আগের কেনাকাটা দেখুন
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex justify-end bg-black/40">
          <button
            type="button"
            aria-label="বন্ধ করুন"
            onClick={() => setOpen(false)}
            className="hidden flex-1 sm:block"
          />
          <div className="flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-lg">
            <div className="flex items-center justify-between gap-3 bg-admin-navy p-4 text-white">
              <p className="truncate text-lg font-bold">{customerName}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-11 rounded-lg border border-white/40 px-4"
              >
                বন্ধ করুন
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loading && <p>লোড হচ্ছে...</p>}
              {!loading && !data && <p>হিসাব আনা যায়নি। আবার চেষ্টা করুন।</p>}

              {data && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      ["দোকানে কেনার বার", String(data.billCount)],
                      ["মোট কিনেছেন", formatPrice(data.totalBought)],
                      ["মোট ছাড় পেয়েছেন", formatPrice(data.totalDiscount)],
                      [
                        data.due < 0 ? "ক্রেতার জমা" : "এখন বাকি",
                        formatPrice(Math.abs(data.due)),
                      ],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-lg bg-admin-bg p-3">
                        <p className="text-sm text-gray-600">{label}</p>
                        <p className="text-xl font-bold">{value}</p>
                      </div>
                    ))}
                  </div>

                  <input
                    type="search"
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.preventDefault();
                    }}
                    placeholder="পণ্যের নাম দিয়ে খুঁজুন"
                    className="mt-4 h-11 w-full rounded-lg border border-gray-300 px-3"
                  />

                  {bills.length === 0 && (
                    <p className="mt-4 text-gray-600">কোনো কেনাকাটা পাওয়া যায়নি।</p>
                  )}

                  {bills.map((bill) => (
                    <div
                      key={bill.id}
                      className="mt-3 rounded-lg border border-gray-200 p-3"
                    >
                      <div className="flex justify-between gap-2 font-semibold">
                        <span>
                          {formatDate(bill.date)}
                          {bill.type === "ONLINE" && " · অনলাইন"}
                        </span>
                        <a
                          href={`/admin/print/${bill.type === "SHOP" ? "sale" : "order"}/${bill.id}`}
                          target="_blank"
                          className="text-sm text-blue-600 underline"
                        >
                          {bill.number}
                        </a>
                      </div>

                      {bill.lines.map((line, index) => (
                        <div key={index} className="mt-2 border-t pt-2 text-sm">
                          <p className="font-medium">{line.name}</p>
                          <p>
                            {line.quantity} × {formatPrice(line.unitPrice)}
                            {line.listPrice > line.unitPrice && (
                              <span className="text-green-700">
                                {" "}
                                (দাম ছিল {formatPrice(line.listPrice)})
                              </span>
                            )}
                            {line.returned > 0 && (
                              <span className="text-red-600">
                                {" "}
                                · ফেরত {line.returned}
                              </span>
                            )}
                          </p>
                        </div>
                      ))}

                      <p className="mt-2 border-t pt-2 text-sm font-semibold">
                        বিল {formatPrice(bill.total)} · ছাড়{" "}
                        {formatPrice(bill.discount)}
                        {bill.paid !== null &&
                          ` · তখন দিয়েছেন ${formatPrice(bill.paid)}`}
                      </p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}