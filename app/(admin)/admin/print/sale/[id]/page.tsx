import Link from "next/link";
import { notFound } from "next/navigation";
import PrintButton from "@/components/admin/printButton";
import SaleMemo from "@/components/admin/saleMemo";
import { customerTypeLabel } from "@/lib/customer-type";
import { requirePermission } from "@/modules/auth/session";
import { getAdminSale } from "@/modules/sales/admin";
import { SALE_PAY_LABELS, type SalePayMethodKey } from "@/modules/sales/validation";

export const dynamic = "force-dynamic";
export const metadata = { title: "মেমো" };

type Props = {
  params: Promise<{ id: string }>;
};

export default async function SalePrintPage({ params }: Props) {
  await requirePermission("pos.sell");

  const { id } = await params;
  if (!id || id.length > 50) notFound();

  // মেমোতে কেনা দাম/লাভ কখনো যাবে না: includeCost সবসময় false
  const s = await getAdminSale(id, false);
  if (!s) notFound();

  const when = new Date(s.createdAt).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Dhaka",
  });

  return (
    <div className="min-h-screen bg-gray-100 p-4 print:min-h-0 print:bg-white print:p-0">
      <style>
        {"@page { size: A5; margin: 7mm; } * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }"}
      </style>

      <div className="mx-auto mb-4 flex max-w-[148mm] items-center justify-between print:hidden">
        <Link href={`/admin/sales/${s.id}`} className="text-sm text-gray-600 hover:text-blue-600">
          ← বিক্রয়ে ফিরে যান
        </Link>
        <PrintButton />
      </div>

      <div className="mx-auto max-w-[148mm] bg-white p-[7mm] shadow print:max-w-none print:p-0 print:shadow-none">
        <SaleMemo
          data={{
            saleNumber: s.saleNumber,
            dateText: when,
            customerName: s.customerName,
            customerPhone: s.customerPhone,
            customerTypeText: s.customerId ? customerTypeLabel(s.customerType) : null,
            items: s.items.map((i) => ({
              name: i.name,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
            })),
            itemsTotal: s.total + s.extraDiscount,
            extraDiscount: s.extraDiscount,
            total: s.total,
            paid: s.paid,
            due: s.due,
            payMethodLabel:
              SALE_PAY_LABELS[s.payMethod as SalePayMethodKey] ?? s.payMethod,
            note: s.note,
            revised: s.edits.length > 0,
            draft: s.status === "DRAFT",
          }}
        />
      </div>
    </div>
  );
}