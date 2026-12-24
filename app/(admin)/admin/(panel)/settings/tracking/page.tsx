import TrackingForm from "@/components/admin/trackingForm";
import { requirePermission } from "@/modules/auth/session";
import { getTrackingSettings } from "@/modules/settings/tracking";

export const dynamic = "force-dynamic";

export default async function TrackingSettingsPage() {
  await requirePermission("staff.manage");
  const settings = await getTrackingSettings();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Ads ও Tracking</h1>
      <p className="text-sm text-gray-500">
        যেটা নেই সেটা ফাঁকা রাখুন। GA4 বা Pixel যদি Tag Manager-এর ভেতরে বসান,
        তাহলে এখানে আবার দেবেন না, নইলে দুইবার গোনা হবে।
      </p>
      <TrackingForm initial={settings} />
    </div>
  );
}