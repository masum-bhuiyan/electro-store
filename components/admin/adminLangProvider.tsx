"use client";

import { createContext, useContext, type ReactNode } from "react";
import { ADMIN_TEXT, type AdminLang, type AdminText } from "@/lib/adminText";

const LangContext = createContext<AdminLang>("en");

export default function AdminLangProvider({
  lang,
  children,
}: {
  lang: AdminLang;
  children: ReactNode;
}) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useAdminText(): AdminText {
  return ADMIN_TEXT[useContext(LangContext)];
}