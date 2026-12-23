"use client";

import { useState } from "react";
import { setHomeCombosAction } from "@/app/(admin)/admin/(panel)/pos/packages/homeToggleActions";

export default function HomeComboToggle({ initial }: { initial: boolean }) {
  const [checked, setChecked] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function toggle(next: boolean) {
    setChecked(next);
    setSaving(true);
    setError("");
    try {
      const result = await setHomeCombosAction(next);
      if (!result.ok) throw new Error();
    } catch {
      setChecked(!next);
      setError("সেভ হয়নি। আবার চেষ্টা করুন।");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={checked}
          disabled={saving}
          onChange={(e) => void toggle(e.target.checked)}
          className="h-4 w-4"
        />
        Home page-এ Combo Packages section দেখাও
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}