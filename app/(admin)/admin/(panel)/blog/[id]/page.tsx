import Link from "next/link";
import { notFound } from "next/navigation";
import BlogForm from "@/components/admin/blogForm";
import { requirePermission } from "@/modules/auth/session";
import { getAdminBlogPost } from "@/modules/blog/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "পোস্ট এডিট" };

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditBlogPostPage({ params }: Props) {
  await requirePermission("blog.manage");

  const { id } = await params;
  if (!id || id.length > 50) notFound();

  const post = await getAdminBlogPost(id);
  if (!post) notFound();

  return (
    <div>
      <p className="mb-2 text-sm">
        <Link href="/admin/blog" className="text-gray-500 hover:text-blue-600">
          ← ব্লগের তালিকা
        </Link>
      </p>
      <h1 className="mb-4 text-2xl font-bold">পোস্ট এডিট</h1>
      <BlogForm mode="edit" initial={post} />
    </div>
  );
}