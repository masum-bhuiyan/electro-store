import Link from "next/link";
import { requirePermission } from "@/modules/auth/session";
import { getAdminBlogPosts } from "@/modules/blog/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "ব্লগ" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function dateText(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });
}

export default async function AdminBlogPage({ searchParams }: Props) {
  await requirePermission("blog.manage");
  const sp = await searchParams;
  const saved = sp.saved === "1";

  const posts = await getAdminBlogPosts();

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">ব্লগ ({posts.length})</h1>
        <Link
          href="/admin/blog/new"
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          + নতুন পোস্ট
        </Link>
      </div>

      {saved && (
        <p className="mb-4 rounded-md bg-green-50 p-3 text-sm text-green-800">
          ✅ সংরক্ষণ হয়েছে।
        </p>
      )}

      {posts.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white p-8 text-center text-gray-500">
          এখনো কোনো পোস্ট নেই। প্রথম পোস্টটা লিখুন।
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-3 font-medium">শিরোনাম</th>
                <th className="px-4 py-3 font-medium">অবস্থা</th>
                <th className="px-4 py-3 font-medium">প্রকাশের তারিখ</th>
                <th className="px-4 py-3 font-medium">লেখক</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {posts.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/blog/${p.id}`}
                      className="font-medium hover:text-blue-600"
                    >
                      {p.title}
                    </Link>
                    <p className="font-mono text-xs text-gray-500">
                      /blog/{p.slug}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {p.isPublished ? (
                      <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                        প্রকাশিত
                      </span>
                    ) : (
                      <span className="rounded bg-gray-200 px-2 py-0.5 text-xs font-medium text-gray-700">
                        খসড়া
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {p.publishedAt ? dateText(p.publishedAt) : "—"}
                  </td>
                  <td className="px-4 py-3">{p.authorName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}