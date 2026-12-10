"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/database";
import { DEFAULT_SETTINGS } from "@/lib/schemas";
import type { Item, Settings, RawCapture, RoutineCompletion, FocusSession } from "@/lib/schemas";

export function useAllItems(): Item[] {
  return useLiveQuery(() => db.items.toArray(), [], []) as Item[];
}

export function useOpenItems(): Item[] {
  return useLiveQuery(
    () => db.items.where("status").equals("open").toArray(),
    [],
    []
  ) as Item[];
}

export function useItemsByCapture(captureId: string): Item[] {
  return useLiveQuery(
    () => db.items.where("captureId").equals(captureId).toArray(),
    [captureId],
    []
  ) as Item[];
}

export function useAllCaptures(): RawCapture[] {
  return useLiveQuery(
    () => db.rawCaptures.orderBy("createdAt").reverse().toArray(),
    [],
    []
  ) as RawCapture[];
}

export function useSettings(): Settings {
  return (
    useLiveQuery(
      () =>
        db.settings
          .get("app")
          .then((s) => ({ ...DEFAULT_SETTINGS, ...(s ?? {}) })),
      [],
      DEFAULT_SETTINGS
    ) ?? DEFAULT_SETTINGS
  );
}

export function useCompletionsForDate(date: string): RoutineCompletion[] {
  return useLiveQuery(
    () => db.routineCompletions.where("date").equals(date).toArray(),
    [date],
    []
  ) as RoutineCompletion[];
}

/** Returns the single running or paused focus session, or null. */
export function useActiveFocusSession(): FocusSession | null {
  return (
    useLiveQuery(
      () =>
        db.focusSessions
          .where("status")
          .anyOf(["running", "paused"])
          .first(),
      [],
      null
    ) ?? null
  );
}

/** Returns all finished focus sessions, newest first. */
export function useFinishedFocusSessions(): FocusSession[] {
  return useLiveQuery(
    () =>
      db.focusSessions
        .where("status")
        .equals("finished")
        .reverse()
        .sortBy("startedAt"),
    [],
    []
  ) as FocusSession[];
}
