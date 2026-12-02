import Link from "next/link";
import BlogForm from "@/components/admin/blogForm";
import { requirePermission } from "@/modules/auth/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "নতুন পোস্ট" };

export default async function NewBlogPostPage() {
  await requirePermission("blog.manage");

  return (
    <div>
      <p className="mb-2 text-sm">
        <Link href="/admin/blog" className="text-gray-500 hover:text-blue-600">
          ← ব্লগের তালিকা
        </Link>
      </p>
      <h1 className="mb-4 text-2xl font-bold">নতুন পোস্ট</h1>
      <BlogForm mode="create" />
    </div>
  );
}