import { db } from "@/db/database";
import type { RoutineCompletion } from "@/lib/schemas";
import { nanoid } from "nanoid";

export async function markRoutineDone(
  itemId: string,
  date: string
): Promise<RoutineCompletion> {
  // Idempotent: skip if already completed today
  const existing = await db.routineCompletions
    .where("[itemId+date]")
    .equals([itemId, date])
    .first();
  if (existing) return existing;

  const completion: RoutineCompletion = {
    id: nanoid(),
    itemId,
    date,
  };
  await db.routineCompletions.add(completion);
  return completion;
}

export async function isRoutineCompletedOnDate(
  itemId: string,
  date: string
): Promise<boolean> {
  const existing = await db.routineCompletions
    .where("[itemId+date]")
    .equals([itemId, date])
    .first();
  return !!existing;
}

export async function getCompletionsForDate(date: string): Promise<RoutineCompletion[]> {
  return db.routineCompletions.where("date").equals(date).toArray();
}

export async function getAllCompletions(): Promise<RoutineCompletion[]> {
  return db.routineCompletions.toArray();
}
