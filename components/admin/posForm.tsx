"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import PrintButton from "@/components/admin/printButton";
import CustomerHistoryButton from "@/components/admin/customerHistory";
import EditableMemo, { type MemoLine } from "@/components/admin/editableMemo";
import SaleMemo, { type MemoData } from "@/components/admin/saleMemo";
import {
  checkBelowCostAction,
  createSaleAction,
  saveDraftAction,
  updateDraftAction,
  editSaleAction,
  lookupSaleCustomerAction,
  searchSaleCustomersAction,
} from "@/app/(admin)/admin/(panel)/sales/actions";
import {
  CUSTOMER_TYPES,
  CUSTOMER_TYPE_LABELS,
  customerTypeLabel,
  nameLabel,
  type CustomerTypeKey,
} from "@/lib/customer-type";
import type { SaleCustomerRow, SaleVariantRow } from "@/modules/sales/search";
import {
  getPackageItemsAction,
  savePackageAction,
  searchPackagesAction,
} from "@/app/(admin)/admin/(panel)/pos/packages/actions";
import type { PackageSearchRow } from "@/modules/packages/admin";

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none";

const cardClass = "rounded-xl border border-gray-200 bg-white p-5";

type Line = MemoLine;

// ড্রাফট এডিটের সময় পেজ থেকে আসা শুরুর তথ্য
export type PosDraftInit = {
  id: string;
  // draft = ড্রাফট এডিট, sale = কনফার্ম হওয়া বিক্রয়ের সংশোধন
  kind: "draft" | "sale";
  saleNumber: string;
  customer: SaleCustomerRow | null;
  looseName: string;
    // ড্রাফট এডিটের সময় আগের ঠিকানা
  customerAddress?: string | null;
  customerType: CustomerTypeKey;
  lines: Line[];
  paid: number;
  extraDiscount: number;
  payMethod: string;
  note: string;
};

const PAY_OPTIONS = [
  { value: "CASH", label: "নগদ" },
  { value: "BKASH", label: "bKash" },
  { value: "NAGAD", label: "Nagad" },
  { value: "BANK", label: "ব্যাংক" },
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function taka(n: number): string {
  return `৳${round2(n).toLocaleString("en-US")}`;
}

function nowText(): string {
  return new Date().toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  });
}

export default function PosForm({
  canViewCost,
  catalog,
  draft,
  initialCustomer,
  initialLines,
}: {
  canViewCost: boolean;
  catalog: SaleVariantRow[];
  draft?: PosDraftInit;
  // বদলে নতুন মাল দেওয়ার সময় আগে থেকে বসানো ক্রেতা
  initialCustomer?: SaleCustomerRow | null;
  // পুরোনো মেমো থেকে কপি করা লাইন
  initialLines?: Line[];
}) {
  const router = useRouter();
  const submitLock = useRef(false);
  const customerCounter = useRef(0);
  const phoneCounter = useRef(0);
  const lossCounter = useRef(0);
  const scanRef = useRef<HTMLInputElement>(null);

  // ক্রেতা
  const [customer, setCustomer] = useState<SaleCustomerRow | null>(
    draft?.customer ?? initialCustomer ?? null
  );
  const [custName, setCustName] = useState(draft?.looseName ?? "");
  const [custPhone, setCustPhone] = useState("");
    const [custAddress, setCustAddress] = useState(draft?.customerAddress ?? "");
  const [custType, setCustType] = useState<CustomerTypeKey>(
    draft?.customerType ?? "RETAIL"
  );
  const [nameResults, setNameResults] = useState<SaleCustomerRow[]>([]);
  const [phoneNotFound, setPhoneNotFound] = useState(false);

  // পণ্য
  const [lines, setLines] = useState<Line[]>(
    draft?.lines ?? initialLines ?? []
  );
  const [query, setQuery] = useState("");
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [lossIds, setLossIds] = useState<string[]>([]);
  
  // প্যাকেজ
  const pkgCounter = useRef(0);
  const [pkgResults, setPkgResults] = useState<PackageSearchRow[]>([]);
  const [pkgMsg, setPkgMsg] = useState<string | null>(null);
  const [pkgOpen, setPkgOpen] = useState(false);
  const [pkgName, setPkgName] = useState("");
  const [pkgSaving, setPkgSaving] = useState(false);
  const [pkgSaved, setPkgSaved] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  // পেমেন্ট
  const [paid, setPaid] = useState<string | null>(
    draft ? String(draft.paid) : null
  ); // null = পুরো টাকা
  const [extraDiscount, setExtraDiscount] = useState(draft?.extraDiscount ?? 0);
  const [payMethod, setPayMethod] = useState(draft?.payMethod ?? "CASH");
  const [note, setNote] = useState(draft?.note ?? "");
  const [reason, setReason] = useState(""); // সংশোধনের কারণ (ঐচ্ছিক)

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<{
    id: string;
    saleNumber: string;
    dateText: string;
  } | null>(null);
  const [today, setToday] = useState("");
  // প্রিন্টের সময় শুধু মেমো ছাপার জন্য body-তে আলাদা কপি
  const [portalEl, setPortalEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setPortalEl(document.body);
    setToday(nowText());
  }, []);

  const phoneDigits = custPhone.replace(/\D/g, "");
    // ক্রেতা বাছলে তার সেভ করা ঠিকানা ঠিকানার ঘরে বসে যাবে।
  // ড্রাফটে আগে সেভ করা ঠিকানা থাকলে প্রথমবার সেটাই থাকবে
  const addressSeeded = useRef(false);
  useEffect(() => {
    if (!customer) return;
    if (!addressSeeded.current) {
      addressSeeded.current = true;
      if (draft?.customerAddress) return;
    }
    setCustAddress(customer.address ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer?.id]);

  // ফোন নম্বর পূরণ হলে পুরনো ক্রেতা খোঁজা
  useEffect(() => {
    if (customer || phoneDigits.length < 11) {
      setPhoneNotFound(false);
      return;
    }
    const myId = ++phoneCounter.current;
    const timer = setTimeout(async () => {
      try {
        const found = await lookupSaleCustomerAction(custPhone);
        if (myId !== phoneCounter.current) return;
        if (found) {
          setCustomer(found);
          setCustName("");
          setCustPhone("");
          setNameResults([]);
          setPhoneNotFound(false);
        } else {
          setPhoneNotFound(true);
        }
      } catch {
        if (myId === phoneCounter.current) setPhoneNotFound(false);
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [custPhone, customer]);

  // নাম বা মোবাইলের যেকোনো ঘরে লিখলে মিল থাকা ক্রেতার তালিকা (লাইভ)
  useEffect(() => {
    const nameTerm = custName.trim();
    const phoneTerm = custPhone.trim();
    // মোবাইলে ৩ অঙ্ক, নামে ২ অক্ষর থেকে। পূর্ণ ১১ অঙ্ক হলে আলাদা lookup কাজ করে
    const usePhone = phoneDigits.length >= 3 && phoneDigits.length < 11;
    const term = usePhone ? phoneTerm : nameTerm.length >= 2 ? nameTerm : "";
    if (customer || !term) {
      setNameResults([]);
      return;
    }
    const myId = ++customerCounter.current;
    const timer = setTimeout(async () => {
      try {
        const rows = await searchSaleCustomersAction(term);
        if (myId === customerCounter.current) setNameResults(rows);
      } catch {
        if (myId === customerCounter.current) setNameResults([]);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [custName, custPhone, phoneDigits, customer]);

  // দাম বদলালে সার্ভারকে জিজ্ঞেস: কোনটা কেনা দামের নিচে
  const priceKey = lines.map((l) => `${l.id}:${l.unitPrice}`).join("|");
  useEffect(() => {
    if (lines.length === 0) {
      setLossIds([]);
      return;
    }
    const myId = ++lossCounter.current;
    const timer = setTimeout(async () => {
      try {
        const ids = await checkBelowCostAction(
          lines.map((l) => ({ variantId: l.id, unitPrice: l.unitPrice }))
        );
        if (myId === lossCounter.current) setLossIds(ids);
      } catch {
        // সতর্কতা না এলেও বিক্রি আটকাবে না
      }
    }, 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priceKey]);

  // ব্রাউজারেই তাৎক্ষণিক খোঁজা
  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return catalog
      .filter((c) => words.every((w) => c.search.includes(w)))
      .slice(0, 8);
  }, [query, catalog]);
  
  // সার্চ বক্সে লিখলে প্যাকেজের নামও খোঁজা
  useEffect(() => {
    const myId = ++pkgCounter.current;
    const term = query.trim();
    if (term.length < 2) {
      setPkgResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const rows = await searchPackagesAction(term);
        if (myId === pkgCounter.current) setPkgResults(rows);
      } catch {
        if (myId === pkgCounter.current) setPkgResults([]);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  // প্যাকেজ বাছলে সব লাইন মেমোতে বসে (সেভ করা দামে)
  async function insertPackage(pkg: PackageSearchRow) {
    setPkgMsg(null);
    setScanMsg(null);
    let items;
    try {
      items = await getPackageItemsAction(pkg.id);
    } catch {
      setPkgMsg("সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।");
      return;
    }
    if (!items) {
      setPkgMsg("প্যাকেজটা পাওয়া যায়নি।");
      return;
    }

    let skipped = 0;
    let short = 0;
    for (const it of items) {
      const row = catalog.find((c) => c.id === it.variantId);
      if (!row) skipped += 1;
      else if (it.quantity > row.stock) short += 1;
    }

    setLines((prev) => {
      const next = [...prev];
      for (const it of items) {
        const row = catalog.find((c) => c.id === it.variantId);
        if (!row) continue;
        const idx = next.findIndex((l) => l.id === it.variantId);
        if (idx >= 0) {
          // মেমোতে আগে থেকে থাকলে পরিমাণ যোগ হয়, দাম আগেরটাই থাকে
          const qty = (Number(next[idx].quantity) || 0) + it.quantity;
          next[idx] = { ...next[idx], quantity: String(qty) };
        } else {
          next.push({
            ...row,
            quantity: String(it.quantity),
            unitPrice: String(it.unitPrice),
          });
        }
      }
      return next;
    });

    let text = `"${pkg.name}" মেমোতে বসানো হয়েছে।`;
    if (skipped > 0) text += ` ${skipped}টা পণ্য এখন বন্ধ বা নেই, তাই বাদ গেছে।`;
    if (short > 0) text += ` ${short}টা পণ্যের স্টক কম, লাল সতর্কতা দেখুন।`;
    setPkgMsg(text);
    setQuery("");
    scanRef.current?.focus();
  }

  // মেমোর বর্তমান লাইনগুলো প্যাকেজ হিসেবে সেভ (ক্রেতার তথ্য যায় না)
  async function savePackage() {
    if (pkgSaving) return;
    setPkgSaving(true);
    setPkgSaved(null);
    try {
      const result = await savePackageAction({
        name: pkgName,
        items: lines.map((l) => ({
          variantId: l.id,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
      });
      if (result.ok) {
        setPkgSaved({ ok: true, text: `"${pkgName.trim()}" প্যাকেজ সেভ হয়েছে।` });
        setPkgName("");
        setPkgOpen(false);
      } else {
        setPkgSaved({ ok: false, text: result.message });
      }
    } catch {
      setPkgSaved({ ok: false, text: "সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।" });
    } finally {
      setPkgSaving(false);
    }
  }

  function addLine(row: SaleVariantRow) {
    if (row.stock < 1) {
      setScanMsg(`"${row.name}": স্টক নেই।`);
      return;
    }
    const existing = lines.find((l) => l.id === row.id);
    if (existing) {
      const next = (Number(existing.quantity) || 0) + 1;
      if (next > row.stock) {
        setScanMsg(`"${row.name}": স্টকে মাত্র ${row.stock}টি আছে।`);
        return;
      }
      setLines((prev) =>
        prev.map((l) => (l.id === row.id ? { ...l, quantity: String(next) } : l))
      );
    } else {
      setLines((prev) => [
        ...prev,
        { ...row, quantity: "1", unitPrice: String(row.price) },
      ]);
    }
    setScanMsg(null);
    setQuery("");
    scanRef.current?.focus();
  }

  // স্ক্যানার কোড টাইপ করে Enter চাপে: SKU বা বারকোড মিললে সরাসরি যোগ
  function handleScanKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const code = query.trim().toLowerCase();
    if (!code) return;

    const exact = catalog.find(
      (c) =>
        c.sku.toLowerCase() === code ||
        (c.barcode && c.barcode.toLowerCase() === code)
    );
    const pick = exact ?? (results.length === 1 ? results[0] : null);

    if (pick) {
      addLine(pick);
    } else if (results.length > 1) {
      setScanMsg("একাধিক পণ্য মিলেছে, তালিকা থেকে বাছুন।");
    } else {
      setScanMsg("কোনো পণ্য পাওয়া যায়নি।");
    }
  }

  function updateLine(id: string, patch: Partial<Line>) {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }

  function removeLine(id: string) {
    setLines((prev) => prev.filter((l) => l.id !== id));
  }

  // + / − বাটন: ১ থেকে স্টক পর্যন্ত
  function changeQty(l: Line, delta: number) {
    const next = (Number(l.quantity) || 0) + delta;
    if (next < 1) return;
    if (next > l.stock) {
      setScanMsg(`"${l.name}": স্টকে মাত্র ${l.stock}টি আছে।`);
      return;
    }
    setScanMsg(null);
    updateLine(l.id, { quantity: String(next) });
  }

  // শুধু দেখানোর হিসাব। আসল হিসাব সার্ভারে হয়
  const itemsTotal = round2(
    lines.reduce(
      (sum, l) => sum + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0),
      0
    )
  );
  const totalQty = lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0);
  // ছাড় মোটের চেয়ে কম না হলে ধরা হবে না
  const discount =
    extraDiscount > 0 && extraDiscount < itemsTotal ? extraDiscount : 0;
  const total = round2(itemsTotal - discount); // প্রদেয় মোট
  const paidValue = paid === null ? String(total) : paid;
  const paidNumber = Number(paidValue) || 0;
  const due = round2(total - paidNumber);
  const hasCustomer = customer !== null || phoneDigits.length >= 11;

  // বাকিটা ছাড় ধরে বিল বন্ধ
  function closeBill() {
    if (due <= 0 || paidNumber <= 0) return;
    setPaid(paidValue);
    setExtraDiscount(round2(discount + due));
  }

  async function submitSale(asDraft: boolean) {
    if (submitLock.current) return;

    submitLock.current = true;
    setSaving(true);
    setFormError(null);

    const payload = {
      customerId: customer?.id ?? "",
      customerType: customer ? customer.type : custType,
      newName: customer ? "" : custName,
      newPhone: customer ? "" : custPhone,
      newType: custType,
      note,
      customerAddress: custAddress.trim(),
      payMethod,
      // নতুন ড্রাফটে টাকা না লিখলে পরিশোধ ০ (ক্রেতা এখনো দেননি)
      paid: asDraft && paid === null ? "0" : paidValue,
      extraDiscount: discount > 0 ? String(discount) : "0",
      items: lines.map((l) => ({
        variantId: l.id,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
      })),
    };

    let navigated = false;
    try {
      const result =
        draft && draft.kind === "sale"
          ? await editSaleAction(draft.id, payload, reason)
          : draft
            ? await updateDraftAction(draft.id, payload, !asDraft)
            : asDraft
              ? await saveDraftAction(payload)
              : await createSaleAction(payload);
      if (result.ok) {
        if (!asDraft) {
          // কনফার্ম হয়েছে: এখানেই মেমো দেখাই, প্রিন্টের বাটনসহ
          setDone({
            id: result.id,
            saleNumber: result.saleNumber,
            dateText: nowText(),
          });
          window.scrollTo({ top: 0 });
          return;
        }
        navigated = true;
        router.push(
          draft
            ? `/admin/sales/${result.id}`
            : "/admin/sales?status=DRAFT&saved=draft"
        );
        return;
      }
      setFormError(result.message);
    } catch {
      setFormError("সংযোগে সমস্যা হয়েছে। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    } finally {
      if (!navigated) {
        submitLock.current = false;
        setSaving(false);
      }
    }
  }

  // যাচাই করে একবার জিজ্ঞেস, তারপর সেভ
  function confirmSale() {
    setFormError(null);
    if (lines.length === 0) return;
    if (due < 0) {
      setFormError("পরিশোধ মোটের চেয়ে বেশি হয়ে গেছে।");
      return;
    }
    if (due > 0 && !hasCustomer) {
      setFormError("বাকিতে বিক্রি করতে ক্রেতার মোবাইল নম্বর দিন।");
      return;
    }
    const ok = window.confirm(
      `সর্বমোট ${taka(total)}, পরিশোধ ${taka(paidNumber)}, বাকি ${taka(due)}। কনফার্ম করবেন?`
    );
    if (ok) void submitSale(false);
  }

  const confirmLabel = saving
    ? "সংরক্ষণ হচ্ছে..."
    : draft?.kind === "sale"
      ? "সংশোধন কনফার্ম করুন"
      : "অর্ডার কনফার্ম করুন";

  if (done) {
    const memo: MemoData = {
      saleNumber: done.saleNumber,
      revised: draft?.kind === "sale",
      dateText: done.dateText,
      customerName: customer?.name ?? (custName.trim() || null),
      customerPhone: customer?.phone ?? (custPhone.trim() || null),
      customerAddress: custAddress.trim() || null,
      items: lines.map((l) => ({
        name: l.name,
        quantity: Number(l.quantity) || 0,
        unitPrice: Number(l.unitPrice) || 0,
      })),
      itemsTotal,
      extraDiscount: discount,
      total,
      paid: paidNumber,
      due,
      payMethodLabel:
        PAY_OPTIONS.find((o) => o.value === payMethod)?.label ?? payMethod,
      note: note.trim() || null,
    };

    return (
      <div className="space-y-4">
        <style>
          {
            "@page { size: A5; margin: 7mm; } @media print { * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } body > *:not(#memo-portal) { display: none !important; } }"
          }
        </style>

        <div className="rounded-md bg-green-50 p-3 text-sm text-green-700">
          {draft?.kind === "sale"
            ? "সংশোধন সংরক্ষণ হয়েছে।"
            : "বিক্রয় কনফার্ম হয়েছে।"}{" "}
          মেমো নম্বর:{" "}
          <span className="font-mono font-bold">{done.saleNumber}</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <PrintButton />
          <button
            type="button"
            onClick={() => window.location.assign("/admin/pos")}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm hover:bg-gray-50"
          >
            + নতুন বিক্রয়
          </button>
          <Link
            href={`/admin/sales/${done.id}`}
            className="text-sm text-blue-600 hover:underline"
          >
            বিক্রয়ের পেজ দেখুন
          </Link>
        </div>

        <div className="mx-auto max-w-[148mm] border border-gray-200 bg-white p-[7mm] shadow">
          <SaleMemo data={memo} />
        </div>

        {portalEl &&
          createPortal(
            <div id="memo-portal" className="hidden print:block">
              <SaleMemo data={memo} />
            </div>,
            portalEl
          )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-24 lg:pb-0">
      {draft && draft.kind === "draft" && (
        <p className="rounded-md bg-yellow-50 p-3 text-sm text-yellow-800">
          ড্রাফট এডিট করছেন:{" "}
          <span className="font-mono">{draft.saleNumber}</span>। পণ্য বদলালে স্টক
          শুধু পার্থক্য অনুযায়ী কমবে বা বাড়বে।
        </p>
      )}
      {draft && draft.kind === "sale" && (
        <p className="rounded-md bg-blue-50 p-3 text-sm text-blue-800">
          কনফার্ম হওয়া বিক্রয় সংশোধন করছেন:{" "}
          <span className="font-mono">{draft.saleNumber}</span>। মেমো নম্বর একই
          থাকবে, আর সংশোধনের লগ জমা থাকবে। ক্রেতা বদলানো যাবে না।
        </p>
      )}

      {/* ক্রেতা */}
      <div className={cardClass}>
        <p className="mb-2 text-sm font-medium text-gray-700">ক্রেতা</p>

        {draft?.kind === "sale" ? (
          <div className="rounded-md bg-gray-50 p-3 text-sm">
            <p className="font-medium">
              {customer?.name ?? (custName.trim() || "Walk-in ক্রেতা")}
            </p>
            {customer && (
              <p className="text-xs text-gray-600">{customer.phone}</p>
            )}
            <p className="mt-1 text-xs text-gray-500">
              সংশোধনে ক্রেতা বদলানো যায় না।
            </p>
            {customer && (
              <div className="mt-2">
                <CustomerHistoryButton
                  key={customer.id}
                  customerId={customer.id}
                  customerName={customer.name}
                />
              </div>
            )}
          </div>
        ) : customer ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-blue-50 p-3 text-sm">
            <div>
              <p className="font-medium">
                {customer.name}{" "}
                <span className="text-xs font-normal text-gray-600">
                  ({customerTypeLabel(customer.type)})
                </span>
              </p>
              <p className="text-xs text-gray-600">
                {customer.contactName && <>{customer.contactName} · </>}
                {customer.phone}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <CustomerHistoryButton
                key={customer.id}
                customerId={customer.id}
                customerName={customer.name}
              />
              <button
                type="button"
                onClick={() => setCustomer(null)}
                className="min-h-11 text-sm text-blue-600 hover:underline"
              >
                বদলান
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-gray-600">
                  {nameLabel(custType)}
                </span>
                <input
                  type="text"
                  value={custName}
                  maxLength={80}
                  onChange={(e) => setCustName(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-gray-600">
                  মোবাইল নম্বর
                </span>
                <input
                  type="text"
                  inputMode="tel"
                  value={custPhone}
                  maxLength={20}
                  placeholder="01XXXXXXXXX"
                  onChange={(e) => setCustPhone(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-gray-600">
                  ধরন
                </span>
                <select
                  value={custType}
                  onChange={(e) =>
                    setCustType(e.target.value as CustomerTypeKey)
                  }
                  className={inputClass}
                >
                  {CUSTOMER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {CUSTOMER_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {nameResults.length > 0 && (
              <ul className="divide-y divide-gray-100 rounded-md border border-gray-200">
                {nameResults.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomer(c);
                        setCustName("");
                        setCustPhone("");
                        setNameResults([]);
                      }}
                      className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-blue-50"
                    >
                      <span>
                        {c.name}
                        <span className="ml-2 text-xs text-gray-500">
                          {customerTypeLabel(c.type)}
                        </span>
                      </span>
                      <span className="text-xs text-gray-500">{c.phone}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {phoneNotFound ? (
              <p className="text-sm text-green-700">
                {custName.trim().length >= 2
                  ? "এই নম্বরে পুরনো ক্রেতা নেই। বিক্রয় সেভ করলে নতুন ক্রেতা হিসেবে জমা হবে।"
                  : "এই নম্বরে পুরনো ক্রেতা নেই। নতুন ক্রেতা হিসেবে জমা করতে নাম লিখুন।"}
              </p>
            ) : (
              <p className="text-xs text-gray-500">
                নাম ও নম্বর ফাঁকা রাখলে walk-in (সরাসরি নগদ ক্রেতা)।
              </p>
            )}
          </div>
        )}
      </div>
            {/* ঠিকানা: মেমোতে যাবে */}
      <div className={cardClass}>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">
            ঠিকানা (মেমোতে যাবে, ঐচ্ছিক)
          </span>
          <textarea
            value={custAddress}
            maxLength={200}
            rows={2}
            onChange={(e) => setCustAddress(e.target.value)}
            className={inputClass}
          />
        </label>
      </div>

      {/* পণ্য খোঁজা / স্ক্যান */}
      <div className={cardClass}>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">
            পণ্য খুঁজুন বা বারকোড স্ক্যান করুন (নাম, SKU, বারকোড বা ব্র্যান্ড)
          </span>
          <input
            ref={scanRef}
            type="text"
            autoFocus
            value={query}
            maxLength={60}
            placeholder="লিখুন অথবা স্ক্যান করুন"
            onChange={(e) => {
              setQuery(e.target.value);
              setScanMsg(null);
            }}
            onKeyDown={handleScanKey}
            className="w-full rounded-md border-2 border-gray-300 bg-white px-4 py-3 text-base focus:border-blue-600 focus:outline-none"
          />
        </label>

        {scanMsg && <p className="mt-2 text-sm text-red-600">{scanMsg}</p>}
        
        {pkgMsg && (
          <p className="mt-2 rounded-md bg-blue-50 p-2 text-sm text-blue-800">
            {pkgMsg}
          </p>
        )}

        {pkgResults.length > 0 && (
          <ul className="mt-2 divide-y divide-yellow-100 rounded-md border border-yellow-300 bg-yellow-50">
            {pkgResults.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => void insertPackage(p)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-yellow-100"
                >
                  <span className="font-medium">📦 {p.name}</span>
                  <span className="shrink-0 text-xs text-gray-600">
                    {p.itemCount}টি পণ্য
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {results.length > 0 && (
          <ul className="mt-2 divide-y divide-gray-100 rounded-md border border-gray-200">
            {results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  disabled={r.stock < 1}
                  onClick={() => addLine(r)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-blue-50 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400"
                >
                  <span>
                    {r.name}
                  </span>
                  <span className="shrink-0 text-xs text-gray-500">
                    {r.stock < 1 ? "স্টক নেই" : `স্টক ${r.stock}`} ·{" "}
                    {taka(r.price)}
                    {lines.some((l) => l.id === r.id) && " · যোগ করা"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {query.trim() !== "" &&
          results.length === 0 &&
          pkgResults.length === 0 &&
          !scanMsg && (
          <p className="mt-2 text-sm text-gray-500">কোনো পণ্য পাওয়া যায়নি।</p>
        )}
      </div>

      {/* মেমো: এখানেই দাম ও পরিমাণ বদলানো যায় */}
      <EditableMemo
        saleNumber={draft?.saleNumber ?? null}
        dateText={today}
        customerName={customer?.name ?? (custName.trim() || "Walk-in ক্রেতা")}
        customerPhone={customer?.phone ?? custPhone.trim()}
        lines={lines}
        lossIds={lossIds}
        canViewCost={canViewCost}
        onStep={changeQty}
        onChange={updateLine}
        onRemove={removeLine}
      >
                {lines.length > 0 && (
          <div className="mb-4 rounded-md border border-dashed border-gray-300 p-3">
            {pkgOpen ? (
              <div className="space-y-2">
                <p className="text-sm font-medium text-gray-700">
                  প্যাকেজের নাম দিন (যেমন: ৩০ হাজারের প্যাকেজ)
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={pkgName}
                    maxLength={80}
                    onChange={(e) => setPkgName(e.target.value)}
                    className={`${inputClass} flex-1`}
                  />
                  <button
                    type="button"
                    disabled={pkgSaving || pkgName.trim().length < 2}
                    onClick={() => void savePackage()}
                    className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:bg-gray-300"
                  >
                    {pkgSaving ? "সেভ হচ্ছে..." : "সেভ"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPkgOpen(false)}
                    className="rounded-md border border-gray-300 px-4 py-2 text-sm"
                  >
                    বাতিল
                  </button>
                </div>
                <p className="text-xs text-gray-500">
                  এখনকার পণ্য, পরিমাণ ও দাম সেভ হবে। ক্রেতার তথ্য সেভ হবে না।
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPkgOpen(true);
                  setPkgSaved(null);
                }}
                className="text-sm font-medium text-blue-700 hover:underline"
              >
                📦 প্যাকেজ হিসেবে সেভ করুন
              </button>
            )}
            {pkgSaved && (
              <p
                className={`mt-2 text-sm ${
                  pkgSaved.ok ? "text-green-700" : "text-red-600"
                }`}
              >
                {pkgSaved.text}
              </p>
            )}
          </div>
        )}
        <div className="ml-auto max-w-sm space-y-3">
          <div className="flex items-center justify-between rounded-md bg-admin-navy px-4 py-3 text-white">
            <span className="text-sm">
              সর্বমোট ({lines.length}টি, পরিমাণ {totalQty})
            </span>
            <span className="text-2xl font-bold">{taka(total)}</span>
          </div>
          {discount > 0 && (
            <p className="text-right text-xs text-gray-600">
              পণ্যের মোট {taka(itemsTotal)} − ছাড় {taka(discount)}{" "}
              <button
                type="button"
                onClick={() => setExtraDiscount(0)}
                className="text-blue-600 underline"
              >
                ছাড় বাতিল
              </button>
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                এখন কত টাকা পেলেন
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={paidValue}
                onChange={(e) => setPaid(e.target.value)}
                className={inputClass}
              />
              {paid !== null && (
                <button
                  type="button"
                  onClick={() => setPaid(null)}
                  className="mt-1 text-xs text-blue-600 underline"
                >
                  পুরো টাকা ধরুন
                </button>
              )}
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                পেমেন্টের মাধ্যম
              </span>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className={inputClass}
              >
                {PAY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div
            className={`flex items-center justify-between rounded-md px-3 py-2 ${
              due === 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
            }`}
          >
            <span className="text-sm font-medium">বাকি</span>
            <span className="text-xl font-bold">{taka(due)}</span>
          </div>
          {due > 0 && !hasCustomer && (
            <p className="text-xs text-red-600">
              বাকিতে বিক্রি করতে ক্রেতার মোবাইল নম্বর দিন।
            </p>
          )}
          {due > 0 && paidNumber > 0 && (
            <button
              type="button"
              onClick={closeBill}
              className="w-full rounded-md border border-green-600 px-3 py-2 text-sm font-medium text-green-700"
            >
              বিল পরিশোধিত করুন (বাকি {taka(due)} ছাড়)
            </button>
          )}

          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">
              নোট (ঐচ্ছিক)
            </span>
            <textarea
              value={note}
              rows={2}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              className={inputClass}
            />
          </label>

          {draft?.kind === "sale" && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-gray-700">
                সংশোধনের কারণ (ঐচ্ছিক)
              </span>
              <input
                type="text"
                value={reason}
                maxLength={200}
                onChange={(e) => setReason(e.target.value)}
                className={inputClass}
              />
            </label>
          )}

          {formError && (
            <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
              {formError}
            </p>
          )}

          <button
            type="button"
            onClick={confirmSale}
            disabled={saving || lines.length === 0}
            className="w-full rounded-lg bg-brand-orange px-4 py-3.5 text-lg font-bold text-brand-teal shadow-md disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none"
          >
            {confirmLabel}
          </button>
          {draft?.kind !== "sale" && (
            <>
              <button
                type="button"
                disabled={saving || lines.length === 0}
                onClick={() => void submitSale(true)}
                className="w-full rounded-md border border-blue-600 px-4 py-2.5 text-sm font-medium text-blue-700 disabled:border-gray-300 disabled:text-gray-400"
              >
                {draft ? "ড্রাফট আপডেট করুন" : "ড্রাফট রাখুন"}
              </button>
              <p className="text-xs text-gray-500">
                ড্রাফটে স্টক আটকে থাকে। ড্রাফট মুছলে স্টক ফেরত আসে।
              </p>
            </>
          )}
        </div>
      </EditableMemo>

      {lines.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 py-3 lg:hidden">
          <div>
            <p className="text-xs text-gray-500">সর্বমোট</p>
            <p className="text-xl font-bold leading-tight">{taka(total)}</p>
          </div>
          <button
            type="button"
            onClick={confirmSale}
            disabled={saving}
            className="rounded-lg bg-brand-orange px-6 py-3 text-base font-bold text-brand-teal disabled:bg-gray-300"
          >
            কনফার্ম করুন
          </button>
        </div>
      )}
    </div>
  );
}