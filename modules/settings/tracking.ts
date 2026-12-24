import { prisma } from "@/lib/prisma";
import {
  TRACKING_FIELDS,
  emptyTracking,
  type TrackingSettings,
} from "@/lib/tracking";

const PREFIX = "tracking_";

export async function getTrackingSettings(): Promise<TrackingSettings> {
  const rows = await prisma.siteSetting.findMany({
    where: { key: { in: TRACKING_FIELDS.map((f) => PREFIX + f.key) } },
  });
  const out = emptyTracking();
  for (const f of TRACKING_FIELDS) {
    const value = rows.find((r) => r.key === PREFIX + f.key)?.value ?? "";
    // database-এ ভুল কিছু থাকলেও script-এ যাবে না
    if (f.pattern.test(value)) out[f.key] = value;
  }
  return out;
}

export async function saveTrackingSettings(
  data: TrackingSettings
): Promise<void> {
  await prisma.$transaction(
    TRACKING_FIELDS.map((f) =>
      prisma.siteSetting.upsert({
        where: { key: PREFIX + f.key },
        create: { key: PREFIX + f.key, value: data[f.key] },
        update: { value: data[f.key] },
      })
    )
  );
}