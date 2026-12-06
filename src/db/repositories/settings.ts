import { db } from "@/db/database";
import type { Settings } from "@/lib/schemas";
import { DEFAULT_SETTINGS } from "@/lib/schemas";

export async function getSettings(): Promise<Settings> {
  const settings = await db.settings.get("app");
  return settings ?? DEFAULT_SETTINGS;
}

export async function saveSettings(patch: Partial<Omit<Settings, "id">>): Promise<Settings> {
  const current = await getSettings();
  const updated: Settings = { ...current, ...patch };
  await db.settings.put(updated);
  return updated;
}
