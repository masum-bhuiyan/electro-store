import StaffManager from "@/components/admin/staffManager";
import { requirePermission } from "@/modules/auth/session";
import { getStaffList } from "@/modules/staff/admin";

export const dynamic = "force-dynamic";

export default async function AdminStaffPage() {
  const me = await requirePermission("staff.manage");
  const staff = await getStaffList();

  return (
    <div>
      <h1 className="mb-2 text-2xl font-bold">কর্মচারী</h1>
      <p className="mb-2 text-sm text-gray-500">
        এখান থেকে ম্যানেজার, সেলস ও একাউন্টস কর্মচারী যোগ ও পরিচালনা করুন।
      </p>
    
      <StaffManager staff={staff} currentUserId={me.id} />
    </div>
  );
}