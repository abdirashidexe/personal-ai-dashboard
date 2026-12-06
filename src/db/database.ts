import Dexie, { type EntityTable } from "dexie";
import type { Item, RawCapture, RoutineCompletion, Settings, FocusSession } from "@/lib/schemas";

export class OrganizerDB extends Dexie {
  items!: EntityTable<Item, "id">;
  rawCaptures!: EntityTable<RawCapture, "id">;
  routineCompletions!: EntityTable<RoutineCompletion, "id">;
  settings!: EntityTable<Settings, "id">;
  focusSessions!: EntityTable<FocusSession, "id">;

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
  }
}

export const db = new OrganizerDB();
