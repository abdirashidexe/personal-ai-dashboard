import { db } from "@/db/database";
import type { Resource } from "@/lib/schemas";
import { nanoid } from "nanoid";

export async function addResource(
  data: Omit<Resource, "id" | "createdAt" | "updatedAt">
): Promise<Resource> {
  const now = new Date().toISOString();
  const resource: Resource = {
    id: nanoid(),
    createdAt: now,
    updatedAt: now,
    ...data,
  };
  await db.resources.add(resource);
  return resource;
}

export async function updateResource(
  id: string,
  patch: Partial<Omit<Resource, "id" | "createdAt">>
): Promise<void> {
  await db.resources.update(id, { ...patch, updatedAt: new Date().toISOString() });
}

export async function deleteResource(id: string): Promise<void> {
  await db.resources.delete(id);
}
