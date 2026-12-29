"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { setAdminLangAction } from "@/app/(admin)/admin/(panel)/langActions";
import type { AdminLang } from "@/lib/adminText";

export default function LangSwitch({ lang }: { lang: AdminLang }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);

  async function change() {
    setSaving(true);
    try {
      await setAdminLangAction(lang === "en" ? "bn" : "en");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <button
      type="button"
      disabled={saving}
      onClick={() => void change()}
      className="rounded-md border border-gray-300 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-50"
    >
      {lang === "en" ? "বাংলা" : "English"}
    </button>
  );
}