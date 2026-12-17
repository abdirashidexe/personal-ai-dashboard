import { db } from "@/db/database";
import type { Reminder } from "@/lib/schemas";
import { nanoid } from "nanoid";

export async function addReminder(text: string): Promise<Reminder> {
  const reminder: Reminder = {
    id: nanoid(),
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  await db.reminders.add(reminder);
  return reminder;
}

export async function updateReminder(id: string, text: string): Promise<void> {
  await db.reminders.update(id, { text: text.trim() });
}

export async function deleteReminder(id: string): Promise<void> {
  await db.reminders.delete(id);
}
