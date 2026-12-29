import { cookies } from "next/headers";
import { ADMIN_LANG_COOKIE, type AdminLang } from "@/lib/adminText";

// cookie-তে "bn" থাকলে বাংলা, নইলে English
export async function getAdminLang(): Promise<AdminLang> {
  const store = await cookies();
  return store.get(ADMIN_LANG_COOKIE)?.value === "bn" ? "bn" : "en";
}