import { db } from "@/db/database";
import type { Settings } from "@/lib/schemas";
import { DEFAULT_SETTINGS } from "@/lib/schemas";

export async function getSettings(): Promise<Settings> {
  const stored = await db.settings.get("app");
  // Merge with defaults so any fields added after a user's first visit still
  // get sensible values (e.g. the new AI fields on an existing install).
  return { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
}

export async function saveSettings(patch: Partial<Omit<Settings, "id">>): Promise<Settings> {
  const current = await getSettings();
  const updated: Settings = { ...current, ...patch };
  await db.settings.put(updated);
  return updated;
}
