import { db } from "@/db/database";
import type { Job, JobStatus } from "@/lib/schemas";
import { nanoid } from "nanoid";

export async function addJob(
  data: Omit<Job, "id" | "createdAt" | "updatedAt">
): Promise<Job> {
  const now = new Date().toISOString();
  const job: Job = {
    id: nanoid(),
    createdAt: now,
    updatedAt: now,
    ...data,
  };
  await db.jobs.add(job);
  return job;
}

export async function updateJob(
  id: string,
  patch: Partial<Omit<Job, "id" | "createdAt">>
): Promise<void> {
  await db.jobs.update(id, { ...patch, updatedAt: new Date().toISOString() });
}

export async function setJobStatus(id: string, status: JobStatus): Promise<void> {
  await db.jobs.update(id, { status, updatedAt: new Date().toISOString() });
}

export async function deleteJob(id: string): Promise<void> {
  await db.jobs.delete(id);
}
