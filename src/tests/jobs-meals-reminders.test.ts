/**
 * Tests for the Jobs, Reminders, and Meals repositories + backup round-trip.
 *
 * fake-indexeddb/auto patches globalThis.indexedDB before Dexie opens its
 * connection, so the whole suite runs without a real browser.
 */

import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";

// Import db after fake-indexeddb/auto so Dexie picks up the in-memory store.
import { db } from "@/db/database";

// Repositories
import { addJob, updateJob, setJobStatus, deleteJob } from "@/db/repositories/jobs";
import { addReminder, updateReminder, deleteReminder } from "@/db/repositories/reminders";
import { addMeal, updateMeal, deleteMeal, getMealsByTime } from "@/db/repositories/meals";

// Backup helpers
import { exportAll, importAll, clearAll } from "@/db/repositories/backup";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Wipe every table between tests so they stay independent. */
async function resetDB() {
  await db.jobs.clear();
  await db.reminders.clear();
  await db.meals.clear();
  await db.items.clear();
  await db.rawCaptures.clear();
  await db.routineCompletions.clear();
  await db.settings.clear();
  await db.focusSessions.clear();
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------

describe("jobs repository", () => {
  beforeEach(resetDB);

  it("adds a job and retrieves it", async () => {
    const job = await addJob({ notes: "Applied to Acme", status: "awaiting" });
    const stored = await db.jobs.get(job.id);
    expect(stored).toBeDefined();
    expect(stored!.notes).toBe("Applied to Acme");
    expect(stored!.status).toBe("awaiting");
  });

  it("updateJob patches notes and status", async () => {
    const job = await addJob({ notes: "Original", status: "awaiting" });
    await updateJob(job.id, { notes: "Updated", status: "interviewing" });
    const stored = await db.jobs.get(job.id);
    expect(stored!.notes).toBe("Updated");
    expect(stored!.status).toBe("interviewing");
  });

  it("setJobStatus changes only the status", async () => {
    const job = await addJob({ notes: "Some notes", status: "awaiting" });
    await setJobStatus(job.id, "rejected");
    const stored = await db.jobs.get(job.id);
    expect(stored!.status).toBe("rejected");
    expect(stored!.notes).toBe("Some notes"); // unchanged
  });

  it("stores optional fields", async () => {
    const job = await addJob({
      notes: "Great opportunity",
      status: "offer",
      appliedDate: "2026-12-01",
      link: "https://example.com/job",
    });
    const stored = await db.jobs.get(job.id);
    expect(stored!.appliedDate).toBe("2026-12-01");
    expect(stored!.link).toBe("https://example.com/job");
  });

  it("deleteJob removes the record", async () => {
    const job = await addJob({ notes: "Gone", status: "awaiting" });
    await deleteJob(job.id);
    const stored = await db.jobs.get(job.id);
    expect(stored).toBeUndefined();
  });

  it("updatedAt advances on update", async () => {
    const job = await addJob({ notes: "Track time", status: "awaiting" });
    const before = job.updatedAt;
    // Wait 2 ms to ensure the timestamp differs
    await new Promise((r) => setTimeout(r, 2));
    await updateJob(job.id, { notes: "Changed" });
    const stored = await db.jobs.get(job.id);
    expect(stored!.updatedAt > before).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Reminders
// ---------------------------------------------------------------------------

describe("reminders repository", () => {
  beforeEach(resetDB);

  it("adds a reminder", async () => {
    const r = await addReminder("Drink water");
    const stored = await db.reminders.get(r.id);
    expect(stored!.text).toBe("Drink water");
  });

  it("trims whitespace on add", async () => {
    const r = await addReminder("  Stretch  ");
    expect(r.text).toBe("Stretch");
  });

  it("updateReminder changes the text", async () => {
    const r = await addReminder("Go outside");
    await updateReminder(r.id, "Go for a walk");
    const stored = await db.reminders.get(r.id);
    expect(stored!.text).toBe("Go for a walk");
  });

  it("deleteReminder removes the record", async () => {
    const r = await addReminder("Meditate");
    await deleteReminder(r.id);
    expect(await db.reminders.get(r.id)).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Meals
// ---------------------------------------------------------------------------

describe("meals repository", () => {
  beforeEach(resetDB);

  it("adds a meal with one time tag", async () => {
    const meal = await addMeal({ name: "Oats", times: ["breakfast"] });
    const stored = await db.meals.get(meal.id);
    expect(stored!.name).toBe("Oats");
    expect(stored!.times).toEqual(["breakfast"]);
  });

  it("adds a meal with multiple time tags", async () => {
    const meal = await addMeal({ name: "Yogurt", times: ["breakfast", "snack"] });
    const stored = await db.meals.get(meal.id);
    expect(stored!.times).toEqual(["breakfast", "snack"]);
  });

  it("getMealsByTime returns only meals for that time", async () => {
    await addMeal({ name: "Eggs", times: ["breakfast"] });
    await addMeal({ name: "Salad", times: ["lunch", "dinner"] });
    await addMeal({ name: "Rice", times: ["dinner"] });
    await addMeal({ name: "Nuts", times: ["snack"] });

    const lunch = await getMealsByTime("lunch");
    expect(lunch.map((m) => m.name)).toContain("Salad");
    expect(lunch.map((m) => m.name)).not.toContain("Eggs");

    const dinner = await getMealsByTime("dinner");
    expect(dinner.map((m) => m.name)).toContain("Salad"); // crossover
    expect(dinner.map((m) => m.name)).toContain("Rice");

    const breakfast = await getMealsByTime("breakfast");
    expect(breakfast.map((m) => m.name)).toContain("Eggs");
    expect(breakfast.map((m) => m.name)).not.toContain("Rice");
  });

  it("updateMeal patches fields", async () => {
    const meal = await addMeal({ name: "Pasta", times: ["dinner"] });
    await updateMeal(meal.id, { name: "Pesto Pasta", notes: "My fav", times: ["lunch", "dinner"] });
    const stored = await db.meals.get(meal.id);
    expect(stored!.name).toBe("Pesto Pasta");
    expect(stored!.notes).toBe("My fav");
    expect(stored!.times).toEqual(["lunch", "dinner"]);
  });

  it("deleteMeal removes the record", async () => {
    const meal = await addMeal({ name: "Soup", times: ["lunch"] });
    await deleteMeal(meal.id);
    expect(await db.meals.get(meal.id)).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Backup round-trip
// ---------------------------------------------------------------------------

describe("backup round-trip with new tables", () => {
  beforeEach(resetDB);

  it("exports and re-imports jobs, reminders and meals intact", async () => {
    // Seed data
    await addJob({ notes: "Frontend @ BigCo", status: "interviewing", link: "https://bigco.com/job" });
    await addJob({ notes: "Backend @ SmallCo", status: "awaiting" });
    await addReminder("Take a break every hour");
    await addReminder("Log off by 7 pm");
    await addMeal({ name: "Avocado toast", times: ["breakfast"] });
    await addMeal({ name: "Wrap", times: ["lunch", "snack"] });

    const bundle = await exportAll();

    expect(bundle.jobs).toHaveLength(2);
    expect(bundle.reminders).toHaveLength(2);
    expect(bundle.meals).toHaveLength(2);

    // Clear and reimport
    await clearAll();
    expect(await db.jobs.count()).toBe(0);
    expect(await db.reminders.count()).toBe(0);
    expect(await db.meals.count()).toBe(0);

    await importAll(bundle);

    const jobs = await db.jobs.toArray();
    const reminders = await db.reminders.toArray();
    const meals = await db.meals.toArray();

    expect(jobs).toHaveLength(2);
    expect(jobs.map((j) => j.notes)).toContain("Frontend @ BigCo");

    expect(reminders).toHaveLength(2);
    expect(reminders.map((r) => r.text)).toContain("Take a break every hour");

    expect(meals).toHaveLength(2);
    const wrap = meals.find((m) => m.name === "Wrap");
    expect(wrap!.times).toEqual(["lunch", "snack"]);
  });

  it("importAll from an old bundle (no jobs/reminders/meals) succeeds with empty tables", async () => {
    const oldBundle = {
      exportedAt: new Date().toISOString(),
      version: 1 as const,
      items: [],
      rawCaptures: [],
      routineCompletions: [],
      focusSessions: [],
      // jobs, reminders, meals deliberately omitted — simulates old export
    };

    // Should parse without throwing because schema uses .default([])
    await importAll(oldBundle);

    expect(await db.jobs.count()).toBe(0);
    expect(await db.reminders.count()).toBe(0);
    expect(await db.meals.count()).toBe(0);
  });
});
