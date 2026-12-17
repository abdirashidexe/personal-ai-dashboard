"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/db/database";
import { DEFAULT_SETTINGS, parseSettings } from "@/lib/schemas";
import type { Item, Settings, RawCapture, RoutineCompletion, FocusSession, Job, Reminder, Meal, Resource } from "@/lib/schemas";

export function useAllItems(): Item[] {
  return useLiveQuery(() => db.items.toArray(), [], []) as Item[];
}

export function useOpenItems(): Item[] {
  return useLiveQuery(
    () => db.items.where("status").anyOf(["open", "in_progress"]).toArray(),
    [],
    []
  ) as Item[];
}

/** Returns items whose completedAt falls on the given YYYY-MM-DD local date. */
export function useItemsCompletedOn(date: string): Item[] {
  return useLiveQuery(
    () =>
      db.items
        .where("status")
        .equals("done")
        .filter((item) => {
          if (!item.completedAt) return false;
          return new Date(item.completedAt).toLocaleDateString("en-CA") === date;
        })
        .toArray(),
    [date],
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

/** Captures that have NOT been sorted yet, newest first. */
export function useUnsortedCaptures(): RawCapture[] {
  return useLiveQuery(
    () =>
      db.rawCaptures
        .filter((c) => !c.sortedAt)
        .reverse()
        .sortBy("createdAt"),
    [],
    []
  ) as RawCapture[];
}

/** Captures that have been sorted, newest first. */
export function useSortedCaptures(): RawCapture[] {
  return useLiveQuery(
    () =>
      db.rawCaptures
        .filter((c) => !!c.sortedAt)
        .reverse()
        .sortBy("createdAt"),
    [],
    []
  ) as RawCapture[];
}

export function useSettings(): Settings {
  return (
    useLiveQuery(
      () => db.settings.get("app").then((s) => parseSettings(s ?? {})),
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

/** Returns all jobs, newest first. */
export function useJobs(): Job[] {
  return useLiveQuery(
    () => db.jobs.orderBy("createdAt").reverse().toArray(),
    [],
    []
  ) as Job[];
}

/** Returns all reminders, oldest first (insertion order). */
export function useReminders(): Reminder[] {
  return useLiveQuery(
    () => db.reminders.orderBy("createdAt").toArray(),
    [],
    []
  ) as Reminder[];
}

/** Returns all meals, oldest first (insertion order). */
export function useMeals(): Meal[] {
  return useLiveQuery(
    () => db.meals.orderBy("createdAt").toArray(),
    [],
    []
  ) as Meal[];
}

/** Returns all resources, newest first. */
export function useResources(): Resource[] {
  return useLiveQuery(
    () => db.resources.orderBy("createdAt").reverse().toArray(),
    [],
    []
  ) as Resource[];
}
