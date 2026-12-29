import type { AdminLang } from "@/lib/adminText";
import { prisma } from "@/lib/prisma";

const keyFor = (userId: string) => `admin_lang_${userId}`;

export async function getAdminLang(userId: string): Promise<AdminLang> {
  const row = await prisma.siteSetting.findUnique({
    where: { key: keyFor(userId) },
  });
  return row?.value === "bn" ? "bn" : "en";
}

export async function saveAdminLang(
  userId: string,
  lang: AdminLang
): Promise<void> {
  await prisma.siteSetting.upsert({
    where: { key: keyFor(userId) },
    create: { key: keyFor(userId), value: lang },
    update: { value: lang },
  });
}