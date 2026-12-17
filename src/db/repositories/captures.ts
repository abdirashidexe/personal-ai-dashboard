import { db } from "@/db/database";
import type { RawCapture } from "@/lib/schemas";
import { nanoid } from "nanoid";

export async function createCapture(
  data: Omit<RawCapture, "id" | "createdAt"> & { id?: string }
): Promise<RawCapture> {
  const capture: RawCapture = {
    ...data,
    id: data.id ?? nanoid(),
    createdAt: new Date().toISOString(),
  };
  await db.rawCaptures.add(capture);
  return capture;
}

export async function getAllCaptures(): Promise<RawCapture[]> {
  return db.rawCaptures.orderBy("createdAt").reverse().toArray();
}

export async function getCapture(id: string): Promise<RawCapture | undefined> {
  return db.rawCaptures.get(id);
}

export async function deleteCapture(id: string): Promise<void> {
  await db.rawCaptures.delete(id);
}

/** Mark a capture as sorted (review completed). */
export async function markCaptureSorted(id: string): Promise<void> {
  await db.rawCaptures.update(id, { sortedAt: new Date().toISOString() });
}

/** Returns all captures that have NOT been sorted yet, newest first. */
export async function getUnsortedCaptures(): Promise<RawCapture[]> {
  return db.rawCaptures
    .filter((c) => !c.sortedAt)
    .reverse()
    .sortBy("createdAt");
}
