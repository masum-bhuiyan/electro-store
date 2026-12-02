"use server";

import { requirePermission } from "@/modules/auth/session";
import {
  createBlogPost,
  updateBlogPost,
  type BlogResult,
} from "@/modules/blog/admin-mutations";
import { validateBlog } from "@/modules/blog/validation";

export async function createBlogPostAction(
  payload: unknown
): Promise<BlogResult> {
  const staff = await requirePermission("blog.manage");

  const checked = validateBlog(payload);
  if (!checked.ok) {
    return {
      ok: false,
      message: "ফর্মের লাল ঘরগুলো ঠিক করুন।",
      errors: checked.errors,
    };
  }
  return createBlogPost(checked.data, staff.name);
}

export async function updateBlogPostAction(
  id: unknown,
  payload: unknown
): Promise<BlogResult> {
  await requirePermission("blog.manage");

  if (typeof id !== "string" || id.length === 0 || id.length > 50) {
    return { ok: false, message: "অনুরোধে সমস্যা হয়েছে। পেজ রিফ্রেশ করুন।" };
  }
  const checked = validateBlog(payload);
  if (!checked.ok) {
    return {
      ok: false,
      message: "ফর্মের লাল ঘরগুলো ঠিক করুন।",
      errors: checked.errors,
    };
  }
  return updateBlogPost(id, checked.data);
}