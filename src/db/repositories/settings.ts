import { db } from "@/db/database";
import type { Settings } from "@/lib/schemas";
import { parseSettings } from "@/lib/schemas";

export async function getSettings(): Promise<Settings> {
  const stored = await db.settings.get("app");
  // parseSettings strips any legacy fields that may be present in old IndexedDB rows.
  return parseSettings(stored ?? {});
}

export async function saveSettings(patch: Partial<Omit<Settings, "id">>): Promise<Settings> {
  const current = await getSettings();
  const updated: Settings = { ...current, ...patch };
  await db.settings.put(updated);
  return updated;
}
