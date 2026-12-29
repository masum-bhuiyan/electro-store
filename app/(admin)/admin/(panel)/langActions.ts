"use server";

import { requireStaff } from "@/modules/auth/session";
import { saveAdminLang } from "@/modules/settings/adminLang";

export async function setAdminLangAction(lang: unknown): Promise<void> {
  const staff = await requireStaff();
  if (lang !== "en" && lang !== "bn") return;
  await saveAdminLang(staff.id, lang);
}