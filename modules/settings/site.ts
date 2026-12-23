import { prisma } from "@/lib/prisma";

const HOME_COMBOS = "home_combos";

export async function getShowHomeCombos(): Promise<boolean> {
  const row = await prisma.siteSetting.findUnique({
    where: { key: HOME_COMBOS },
  });
  return row?.value === "1";
}

export async function setShowHomeCombos(show: boolean): Promise<void> {
  const value = show ? "1" : "0";
  await prisma.siteSetting.upsert({
    where: { key: HOME_COMBOS },
    create: { key: HOME_COMBOS, value },
    update: { value },
  });
}