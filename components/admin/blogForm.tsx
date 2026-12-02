"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  createBlogPostAction,
  updateBlogPostAction,
} from "@/app/(admin)/admin/(panel)/blog/actions";
import type { AdminBlogDetail } from "@/modules/blog/admin";
import ImageUploader from "@/components/admin/imageUploader";

const inputClass =
  "w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none";

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">
        {label}
      </span>
      {children}
      {hint && !error && (
        <span className="mt-1 block text-xs text-gray-500">{hint}</span>
      )}
      {error && <span className="mt-1 block text-sm text-red-600">{error}</span>}
    </label>
  );
}

type Props = {
  mode: "create" | "edit";
  initial?: AdminBlogDetail;
};

export default function BlogForm({ mode, initial }: Props) {
  const router = useRouter();
  const submitLock = useRef(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const [form, setForm] = useState({
    title: initial?.title ?? "",
    slug: initial?.slug ?? "",
    excerpt: initial?.excerpt ?? "",
    content: initial?.content ?? "",
    coverImage: initial?.coverImage ?? "",
    seoTitle: initial?.seoTitle ?? "",
    seoDescription: initial?.seoDescription ?? "",
    isPublished: initial?.isPublished ?? false,
  });
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function setField<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleTitle(value: string) {
    setForm((prev) => ({
      ...prev,
      title: value,
      slug: slugTouched ? prev.slug : slugify(value),
    }));
  }

  // ---- টুলবার: লেখার ঘরে চিহ্ন বসানো ----
  function putCursor(start: number, end: number) {
    requestAnimationFrame(() => {
      const el = textRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(start, end);
    });
  }

  function wrap(before: string, after: string, placeholder: string) {
    const el = textRef.current;
    if (!el) return;
    const s = el.selectionStart;
    const e = el.selectionEnd;
    const sel = form.content.slice(s, e) || placeholder;
    const next =
      form.content.slice(0, s) + before + sel + after + form.content.slice(e);
    setField("content", next);
    putCursor(s + before.length, s + before.length + sel.length);
  }

  function linePrefix(prefix: string) {
    const el = textRef.current;
    if (!el) return;
    const s = el.selectionStart;
    const lineStart = form.content.lastIndexOf("\n", s - 1) + 1;
    const next =
      form.content.slice(0, lineStart) + prefix + form.content.slice(lineStart);
    setField("content", next);
    putCursor(s + prefix.length, s + prefix.length);
  }

  function askUrl(question: string): string | null {
    const url = window.prompt(question)?.trim();
    if (!url) return null;
    if (!/^https?:\/\//i.test(url) && !url.startsWith("/")) {
      window.alert("লিংক https:// দিয়ে শুরু হতে হবে।");
      return null;
    }
    return url;
  }

  function addLink() {
    const url = askUrl("লিংকের ঠিকানা (https://...)");
    if (url) wrap("[", `](${url})`, "লিংকের লেখা");
  }

  function addImage() {
    const url = askUrl("ছবির লিংক (Cloudinary-র https://...)");
    if (!url) return;
    const el = textRef.current;
    if (!el) return;
    const s = el.selectionStart;
    const snippet = `\n\n![ছবির বর্ণনা](${url})\n\n`;
    setField(
      "content",
      form.content.slice(0, s) + snippet + form.content.slice(el.selectionEnd)
    );
    putCursor(s + snippet.length, s + snippet.length);
  }
    // আপলোড শেষ হলে লেখার কার্সারের জায়গায় ছবির চিহ্ন বসে
  function insertUploadedImage(url: string) {
    const el = textRef.current;
    const pos = el ? el.selectionStart : form.content.length;
    const end = el ? el.selectionEnd : form.content.length;
    const snippet = `\n\n![ছবির বর্ণনা](${url})\n\n`;
    setForm((prev) => ({
      ...prev,
      content: prev.content.slice(0, pos) + snippet + prev.content.slice(end),
    }));
    putCursor(pos + snippet.length, pos + snippet.length);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitLock.current) return;

    submitLock.current = true;
    setSaving(true);
    setFormError(null);
    setErrors({});

    let navigated = false;
    try {
      const result =
        mode === "create"
          ? await createBlogPostAction(form)
          : await updateBlogPostAction(initial?.id, form);

      if (result.ok) {
        navigated = true;
        router.push("/admin/blog?saved=1");
        return;
      }
      setFormError(result.message);
      if (result.errors) setErrors(result.errors);
    } catch {
      setFormError("সংযোগে সমস্যা হয়েছে। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    } finally {
      if (!navigated) {
        submitLock.current = false;
        setSaving(false);
      }
    }
  }

  const tool =
    "inline-flex h-9 min-w-9 items-center justify-center rounded-md border border-gray-300 bg-white px-2.5 text-sm hover:bg-gray-50";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="text-lg font-bold">পোস্টের তথ্য</h2>

        <Field label="শিরোনাম" error={errors.title}>
          <input
            type="text"
            value={form.title}
            maxLength={150}
            onChange={(e) => handleTitle(e.target.value)}
            className={inputClass}
          />
        </Field>

        <Field
          label="slug (ঠিকানার অংশ)"
          error={errors.slug}
          hint={
            mode === "edit"
              ? "সাবধান: প্রকাশের পর slug বদলালে পুরোনো লিংক কাজ করবে না।"
              : "বাংলা শিরোনামে নিজে ইংরেজিতে লিখুন, যেমন: best-soldering-iron-for-mobile-repair"
          }
        >
          <input
            type="text"
            value={form.slug}
            maxLength={100}
            onChange={(e) => {
              setSlugTouched(true);
              setField("slug", e.target.value);
            }}
            className={`${inputClass} font-mono`}
          />
        </Field>

        <Field
          label="ছোট সারাংশ (তালিকায় দেখাবে)"
          error={errors.excerpt}
          hint={`${form.excerpt.length}/300`}
        >
          <textarea
            value={form.excerpt}
            rows={3}
            maxLength={300}
            onChange={(e) => setField("excerpt", e.target.value)}
            className={inputClass}
          />
        </Field>

                <div className="space-y-2">
          <Field
            label="কভার ছবি (ঐচ্ছিক)"
            error={errors.coverImage}
            hint="আপলোড করলে লিংক নিজে বসে যাবে। তালিকা ও শেয়ারে এই ছবি দেখাবে।"
          >
            <input
              type="text"
              value={form.coverImage}
              onChange={(e) => setField("coverImage", e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <ImageUploader
            target="blog"
            label="কভার ছবি আপলোড করুন"
            onUploaded={(url) => setField("coverImage", url)}
          />
          {form.coverImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={form.coverImage}
              alt="কভার ছবির প্রিভিউ"
              className="h-32 w-auto rounded-md border border-gray-200 object-cover"
            />
          )}
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="text-lg font-bold">লেখা</h2>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => wrap("**", "**", "মোটা লেখা")}
            className={`${tool} font-bold`}
            title="মোটা"
          >
            B
          </button>
          <button
            type="button"
            onClick={() => linePrefix("## ")}
            className={tool}
            title="বড় উপশিরোনাম"
          >
            হেডিং
          </button>
          <button
            type="button"
            onClick={() => linePrefix("### ")}
            className={tool}
            title="ছোট উপশিরোনাম"
          >
            উপ-হেডিং
          </button>
          <button
            type="button"
            onClick={() => linePrefix("- ")}
            className={tool}
            title="তালিকা"
          >
            • তালিকা
          </button>
          <button type="button" onClick={addLink} className={tool}>
            লিংক
          </button>
          <button type="button" onClick={addImage} className={tool}>
            ছবি
          </button>
                    <ImageUploader
            target="blog"
            label="ছবি আপলোড"
            onUploaded={insertUploadedImage}
          />
        </div>

        <textarea
          ref={textRef}
          value={form.content}
          rows={20}
          maxLength={50000}
          onChange={(e) => setField("content", e.target.value)}
          className={`${inputClass} leading-7`}
        />
        {errors.content && (
          <p className="text-sm text-red-600">{errors.content}</p>
        )}
        <p className="text-xs text-gray-500">
          নতুন অনুচ্ছেদের জন্য একটা ফাঁকা লাইন ছাড়ুন। হেডিং বা তালিকা করতে লাইনের
          ভেতরে কার্সার রেখে বাটন চাপুন। লেখা বাছাই করে B বা লিংক চাপলে ওই অংশেই বসবে।
        </p>
      </section>

      <section className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="text-lg font-bold">SEO (ঐচ্ছিক)</h2>
        <p className="text-xs text-gray-500">
          ফাঁকা রাখলে শিরোনাম ও সারাংশই Google-এ দেখাবে।
        </p>
        <Field
          label="SEO শিরোনাম"
          error={errors.seoTitle}
          hint={`${form.seoTitle.length}/70`}
        >
          <input
            type="text"
            value={form.seoTitle}
            maxLength={70}
            onChange={(e) => setField("seoTitle", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field
          label="SEO বিবরণ"
          error={errors.seoDescription}
          hint={`${form.seoDescription.length}/170`}
        >
          <textarea
            value={form.seoDescription}
            rows={2}
            maxLength={170}
            onChange={(e) => setField("seoDescription", e.target.value)}
            className={inputClass}
          />
        </Field>
      </section>

      <section className="rounded-lg border border-gray-200 bg-white p-5">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isPublished}
            onChange={(e) => setField("isPublished", e.target.checked)}
          />
          প্রকাশিত (সাইটে সবাই দেখতে পাবে)
        </label>
        <p className="mt-1 text-xs text-gray-500">
          টিক না দিলে খসড়া হিসেবে থাকবে, শুধু আপনারা দেখবেন।
        </p>
      </section>

      {formError && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {formError}
        </p>
      )}

      <div className="sticky bottom-0 z-20 -mx-4 -mb-5 flex flex-wrap items-center gap-4 border-t border-gray-200 bg-white px-4 py-3 shadow-[0_-2px_8px_rgba(0,0,0,0.08)] lg:-mx-8 lg:px-8">
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600"
        >
          {saving ? "সংরক্ষণ হচ্ছে..." : "সংরক্ষণ করুন"}
        </button>
        <Link href="/admin/blog" className="text-sm text-gray-500 underline">
          বাতিল
        </Link>
        {mode === "edit" && initial?.isPublished && (
          <a
            href={`/blog/${initial.slug}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-blue-600 underline"
          >
            সাইটে দেখুন
          </a>
        )}
      </div>
    </form>
  );
}