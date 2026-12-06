import { db } from "@/db/database";
import {
  ExportBundleSchema,
  type ExportBundle,
} from "@/lib/schemas";

export async function exportAll(): Promise<ExportBundle> {
  const [items, rawCaptures, routineCompletions, settingsArr, focusSessions] =
    await Promise.all([
      db.items.toArray(),
      db.rawCaptures.toArray(),
      db.routineCompletions.toArray(),
      db.settings.toArray(),
      db.focusSessions.toArray(),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    items,
    rawCaptures,
    routineCompletions,
    settings: settingsArr[0],
    focusSessions,
  };
}

export async function importAll(bundle: unknown): Promise<void> {
  const parsed = ExportBundleSchema.parse(bundle);

  await db.transaction(
    "rw",
    [db.items, db.rawCaptures, db.routineCompletions, db.settings, db.focusSessions],
    async () => {
      await db.items.clear();
      await db.rawCaptures.clear();
      await db.routineCompletions.clear();
      await db.settings.clear();
      await db.focusSessions.clear();

      if (parsed.items.length) await db.items.bulkAdd(parsed.items);
      if (parsed.rawCaptures.length) await db.rawCaptures.bulkAdd(parsed.rawCaptures);
      if (parsed.routineCompletions.length)
        await db.routineCompletions.bulkAdd(parsed.routineCompletions);
      if (parsed.settings) await db.settings.put(parsed.settings);
      if (parsed.focusSessions.length)
        await db.focusSessions.bulkAdd(parsed.focusSessions);
    }
  );
}

export async function clearAll(): Promise<void> {
  await db.transaction(
    "rw",
    [db.items, db.rawCaptures, db.routineCompletions, db.settings, db.focusSessions],
    async () => {
      await db.items.clear();
      await db.rawCaptures.clear();
      await db.routineCompletions.clear();
      await db.settings.clear();
      await db.focusSessions.clear();
    }
  );
}
