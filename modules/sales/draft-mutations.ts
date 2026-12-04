import { prisma } from "@/lib/prisma";

export type DraftResult = { ok: true } | { ok: false; message: string };

class DraftError extends Error {}

// ড্রাফট মোছা: স্টক কাটা হয়নি, তাই ফেরত দেওয়ারও কিছু নেই
export async function deleteDraft(
  id: string,
  staffName: string
): Promise<DraftResult> {
  try {
    await prisma.$transaction(
      async (tx) => {
        // একসাথে দুইজন কনফার্ম/ডিলিট করলে একজনই পাবে
        await tx.$queryRaw`SELECT id FROM "Sale" WHERE id = ${id} FOR UPDATE`;

        const sale = await tx.sale.findUnique({ where: { id } });
        if (!sale) throw new DraftError("ড্রাফট পাওয়া যায়নি।");
        if (sale.status !== "DRAFT") {
          throw new DraftError("এটা আর ড্রাফট নেই, মোছা যাবে না।");
        }

        await tx.sale.delete({ where: { id } });
      },
      { maxWait: 5000, timeout: 20000 }
    );
    return { ok: true };
  } catch (e) {
    if (e instanceof DraftError) return { ok: false, message: e.message };
    console.error("deleteDraft failed:", staffName, e);
    return { ok: false, message: "ড্রাফট মোছা যায়নি। আবার চেষ্টা করুন।" };
  }
}

// ড্রাফট কনফার্ম: এখনই স্টক কমে
export async function confirmDraft(id: string): Promise<DraftResult> {
  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Sale" WHERE id = ${id} FOR UPDATE`;

        const sale = await tx.sale.findUnique({
          where: { id },
          include: { items: true },
        });
        if (!sale) throw new DraftError("ড্রাফট পাওয়া যায়নি।");
        if (sale.status !== "DRAFT") {
          throw new DraftError("এটা আগেই কনফার্ম হয়ে গেছে।");
        }
        // walk-in-এর বাকি চলবে না (POS-এর নিয়মই)
        if (!sale.customerId && sale.paid.lt(sale.subtotal)) {
          throw new DraftError(
            "ক্রেতার ফোন নম্বর ছাড়া বাকি রেখে কনফার্ম করা যাবে না। এই ড্রাফট মুছে ফোন নম্বরসহ নতুন করে করুন।"
          );
        }

        const items = [...sale.items].sort((a, b) =>
          a.variantId.localeCompare(b.variantId)
        );
        for (const it of items) {
          const v = await tx.productVariant.findUnique({
            where: { id: it.variantId },
            include: { product: { select: { isActive: true } } },
          });
          if (!v || !v.product.isActive) {
            throw new DraftError(`"${it.name}" বন্ধ আছে, বিক্রি করা যাবে না।`);
          }

          const dec = await tx.productVariant.updateMany({
            where: { id: it.variantId, stock: { gte: it.quantity } },
            data: { stock: { decrement: it.quantity } },
          });
          if (dec.count !== 1) {
            throw new DraftError(
              `"${it.name}": স্টকে এতগুলো নেই (এখন ${v.stock}টি)।`
            );
          }

          await tx.stockMovement.create({
            data: {
              variantId: it.variantId,
              change: -it.quantity,
              reason: "SALE",
              note: `${sale.saleNumber} (ড্রাফট কনফার্ম) — ${sale.staffName}`,
            },
          });
          // লাভের হিসাবের জন্য কনফার্মের সময়ের কেনা দাম
          await tx.saleItem.update({
            where: { id: it.id },
            data: { unitCost: v.costPrice },
          });
        }

        await tx.sale.update({ where: { id }, data: { status: "CONFIRMED" } });
      },
      { maxWait: 5000, timeout: 20000 }
    );
    return { ok: true };
  } catch (e) {
    if (e instanceof DraftError) return { ok: false, message: e.message };
    console.error("confirmDraft failed:", e);
    return { ok: false, message: "কনফার্ম করা যায়নি। আবার চেষ্টা করুন।" };
  }
}