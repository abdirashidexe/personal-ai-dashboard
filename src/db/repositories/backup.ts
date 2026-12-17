import { db } from "@/db/database";
import {
  ExportBundleSchema,
  type ExportBundle,
} from "@/lib/schemas";

export async function exportAll(): Promise<ExportBundle> {
  const [items, rawCaptures, routineCompletions, settingsArr, focusSessions, jobs, reminders, meals] =
    await Promise.all([
      db.items.toArray(),
      db.rawCaptures.toArray(),
      db.routineCompletions.toArray(),
      db.settings.toArray(),
      db.focusSessions.toArray(),
      db.jobs.toArray(),
      db.reminders.toArray(),
      db.meals.toArray(),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    version: 1,
    items,
    rawCaptures,
    routineCompletions,
    settings: settingsArr[0],
    focusSessions,
    jobs,
    reminders,
    meals,
  };
}

export async function importAll(bundle: unknown): Promise<void> {
  const parsed = ExportBundleSchema.parse(bundle);

  await db.transaction(
    "rw",
    [db.items, db.rawCaptures, db.routineCompletions, db.settings, db.focusSessions, db.jobs, db.reminders, db.meals],
    async () => {
      await db.items.clear();
      await db.rawCaptures.clear();
      await db.routineCompletions.clear();
      await db.settings.clear();
      await db.focusSessions.clear();
      await db.jobs.clear();
      await db.reminders.clear();
      await db.meals.clear();

      if (parsed.items.length) await db.items.bulkAdd(parsed.items);
      if (parsed.rawCaptures.length) await db.rawCaptures.bulkAdd(parsed.rawCaptures);
      if (parsed.routineCompletions.length)
        await db.routineCompletions.bulkAdd(parsed.routineCompletions);
      if (parsed.settings) await db.settings.put(parsed.settings);
      if (parsed.focusSessions.length)
        await db.focusSessions.bulkAdd(parsed.focusSessions);
      if (parsed.jobs.length) await db.jobs.bulkAdd(parsed.jobs);
      if (parsed.reminders.length) await db.reminders.bulkAdd(parsed.reminders);
      if (parsed.meals.length) await db.meals.bulkAdd(parsed.meals);
    }
  );
}

export async function clearAll(): Promise<void> {
  await db.transaction(
    "rw",
    [db.items, db.rawCaptures, db.routineCompletions, db.settings, db.focusSessions, db.jobs, db.reminders, db.meals],
    async () => {
      await db.items.clear();
      await db.rawCaptures.clear();
      await db.routineCompletions.clear();
      await db.settings.clear();
      await db.focusSessions.clear();
      await db.jobs.clear();
      await db.reminders.clear();
      await db.meals.clear();
    }
  );
}
