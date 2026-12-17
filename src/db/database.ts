import Dexie, { type EntityTable } from "dexie";
import type { Item, RawCapture, RoutineCompletion, Settings, FocusSession, Job, Reminder, Meal, Resource } from "@/lib/schemas";

export class OrganizerDB extends Dexie {
  items!: EntityTable<Item, "id">;
  rawCaptures!: EntityTable<RawCapture, "id">;
  routineCompletions!: EntityTable<RoutineCompletion, "id">;
  settings!: EntityTable<Settings, "id">;
  focusSessions!: EntityTable<FocusSession, "id">;
  jobs!: EntityTable<Job, "id">;
  reminders!: EntityTable<Reminder, "id">;
  meals!: EntityTable<Meal, "id">;
  resources!: EntityTable<Resource, "id">;

  constructor() {
    super("OrganizerDB");
    this.version(1).stores({
      items: "id, type, status, dueDate, date, captureId, createdAt",
      rawCaptures: "id, createdAt",
      routineCompletions: "id, [itemId+date], date, itemId",
      settings: "id",
    });
    this.version(2).stores({
      items: "id, type, status, dueDate, date, captureId, createdAt",
      rawCaptures: "id, createdAt",
      routineCompletions: "id, [itemId+date], date, itemId",
      settings: "id",
      focusSessions: "id, status, startedAt",
    });
    this.version(3).stores({
      items: "id, type, status, dueDate, date, captureId, createdAt",
      rawCaptures: "id, createdAt",
      routineCompletions: "id, [itemId+date], date, itemId",
      settings: "id",
      focusSessions: "id, status, startedAt",
      jobs: "id, status, createdAt",
      reminders: "id, createdAt",
      meals: "id, *times, createdAt",
    });
    // v4: add sortedAt index to rawCaptures.
    // Existing captures that already have linked items are marked sorted
    // (sortedAt = createdAt) so they appear in History. Captures with no
    // linked items surface in the new Unsorted Dumps section.
    this.version(4)
      .stores({
        items: "id, type, status, dueDate, date, captureId, createdAt",
        rawCaptures: "id, createdAt, sortedAt",
        routineCompletions: "id, [itemId+date], date, itemId",
        settings: "id",
        focusSessions: "id, status, startedAt",
        jobs: "id, status, createdAt",
        reminders: "id, createdAt",
        meals: "id, *times, createdAt",
      })
      .upgrade(async (tx) => {
        // Find all captureIds that have at least one linked item.
        const allItems = await tx.table("items").toArray() as Item[];
        const capturedIds = new Set(allItems.map((i) => i.captureId).filter(Boolean) as string[]);

        await tx.table("rawCaptures").toCollection().modify((capture: RawCapture) => {
          if (capturedIds.has(capture.id) && !capture.sortedAt) {
            capture.sortedAt = capture.createdAt;
          }
        });
      });
    // v5: add resources table.
    this.version(5).stores({
      items: "id, type, status, dueDate, date, captureId, createdAt",
      rawCaptures: "id, createdAt, sortedAt",
      routineCompletions: "id, [itemId+date], date, itemId",
      settings: "id",
      focusSessions: "id, status, startedAt",
      jobs: "id, status, createdAt",
      reminders: "id, createdAt",
      meals: "id, *times, createdAt",
      resources: "id, createdAt",
    });
  }
}

export const db = new OrganizerDB();
