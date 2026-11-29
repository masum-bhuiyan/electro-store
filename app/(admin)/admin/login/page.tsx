import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/loginForm";
import { getCurrentStaff } from "@/modules/auth/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "অ্যাডমিন লগইন" };

export default async function AdminLoginPage() {
  // আগেই লগইন করা থাকলে আবার ফর্ম দেখানোর দরকার নেই
  if (await getCurrentStaff()) redirect("/admin");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-admin-navy px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-2xl bg-white p-2 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Bhuiyan Tools"
              width={80}
              height={80}
              className="h-20 w-20 object-contain"
            />
          </div>
          <h1 className="font-heading text-2xl font-semibold text-white">
            Bhuiyan Tools
          </h1>
          <p className="mt-1 text-sm text-[#8FB0D0]">অ্যাডমিন প্যানেল</p>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xl sm:p-8">
          <h2 className="mb-5 text-lg font-semibold text-admin-navy">
            লগইন করুন
          </h2>
          <LoginForm />
        </div>

        <p className="mt-6 text-center text-xs text-[#8FB0D0]">
          Original Tools. Honest Price.
        </p>
      </div>
    </div>
  );
}