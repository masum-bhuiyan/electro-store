"use client";

import { useState } from "react";
import { saveTrackingAction } from "@/app/(admin)/admin/(panel)/settings/tracking/actions";
import { TRACKING_FIELDS, type TrackingSettings } from "@/lib/tracking";

export default function TrackingForm({ initial }: { initial: TrackingSettings }) {
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);

  async function save() {
    setSaving(true);
    setMsg(null);
    try {
      setMsg(await saveTrackingAction(values));
    } catch {
      setMsg({ ok: false, message: "সংযোগে সমস্যা হয়েছে।" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5">
      {TRACKING_FIELDS.map((f) => (
        <label key={f.key} className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">{f.label}</span>
          <input
            type="text"
            value={values[f.key]}
            placeholder={f.hint}
            maxLength={100}
            onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
          />
        </label>
      ))}

      {msg && (
        <p className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.message}</p>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={() => void save()}
        className="min-h-11 rounded-md bg-blue-600 px-5 py-2 text-sm font-medium text-white disabled:bg-gray-300"
      >
        {saving ? "সেভ হচ্ছে..." : "সেভ করুন"}
      </button>
    </div>
  );
}