"use server";

import { requirePermission } from "@/modules/auth/session";
import { signUpload } from "@/modules/uploads/sign";
import type { UploadSignature, UploadTarget } from "@/modules/uploads/sign";

export type SignResult =
  | { ok: true; data: UploadSignature }
  | { ok: false; error: string };

export async function getUploadSignatureAction(target: UploadTarget): Promise<SignResult> {
  if (target === "blog") await requirePermission("blog.manage");
  else if (target === "product") await requirePermission("products.edit");
    else if (target === "package") await requirePermission("products.edit");
  else return { ok: false, error: "ভুল ধরনের আপলোড।" };

  try {
    return { ok: true, data: signUpload(target) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "আপলোডের অনুমতি তৈরি হয়নি।" };
  }
}