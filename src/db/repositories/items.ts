import { db } from "@/db/database";
import type { Item } from "@/lib/schemas";
import { nanoid } from "nanoid";

export async function createItem(
  draft: Omit<Item, "id" | "createdAt" | "updatedAt"> & { id?: string }
): Promise<Item> {
  const now = new Date().toISOString();
  const item: Item = {
    ...draft,
    id: draft.id ?? nanoid(),
    createdAt: now,
    updatedAt: now,
  };
  await db.items.add(item);
  return item;
}

export async function getItem(id: string): Promise<Item | undefined> {
  return db.items.get(id);
}

export async function getAllItems(): Promise<Item[]> {
  return db.items.toArray();
}

export async function getItemsByCapture(captureId: string): Promise<Item[]> {
  return db.items.where("captureId").equals(captureId).toArray();
}

export async function getItemsByType(type: Item["type"]): Promise<Item[]> {
  return db.items.where("type").equals(type).toArray();
}

export async function getOpenItems(): Promise<Item[]> {
  return db.items.where("status").equals("open").toArray();
}

export async function updateItem(
  id: string,
  patch: Partial<Omit<Item, "id" | "createdAt">>
): Promise<void> {
  await db.items.update(id, { ...patch, updatedAt: new Date().toISOString() });
}

export async function deleteItem(id: string): Promise<void> {
  await db.items.delete(id);
}

export async function setItemStatus(
  id: string,
  status: "open" | "in_progress" | "done"
): Promise<void> {
  const patch: Partial<import("@/lib/schemas").Item> = { status };
  if (status === "done") {
    patch.completedAt = new Date().toISOString();
  } else {
    patch.completedAt = undefined;
  }
  await updateItem(id, patch);
}

export async function markDone(id: string): Promise<void> {
  await setItemStatus(id, "done");
}

export async function postponeItem(
  id: string,
  dueDate: string | undefined
): Promise<void> {
  await updateItem(id, { dueDate });
}
