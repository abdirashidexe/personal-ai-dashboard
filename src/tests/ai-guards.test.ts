/**
 * Unit tests for src/lib/ai/guards.ts — applyGuards.
 *
 * Tests verify that each guard fires on the right input and that
 * the returned item has the expected type, category, and fields.
 * Guards are applied in priority order; a higher-priority guard prevents
 * lower-priority ones from running.
 */

import { describe, it, expect } from "vitest";
import { applyGuards } from "@/lib/ai/guards";
import type { DraftItem } from "@/lib/schemas";
import { nanoid } from "nanoid";

// Fixed now — Wednesday 2026-12-10
const NOW = new Date("2026-12-10T08:00:00");

// Minimal DraftItem factory used as the "AI output" before guards run
function makeDraft(overrides: Partial<DraftItem> = {}): DraftItem {
  return {
    id: nanoid(),
    type: "task",
    title: "placeholder",
    sourceText: "",
    captureId: "test",
    origin: "ai",
    ...overrides,
  };
}

// ── Guard 1: no alphanumeric content → review ─────────────────────────────────

describe("applyGuards — guard 1 (no alphanumeric → review)", () => {
  it("converts '?' to review", () => {
    const result = applyGuards(makeDraft({ sourceText: "?" }), "?", NOW);
    expect("type" in result).toBe(false);
    expect((result as { reason: string }).reason).toBe("Too short to process");
  });

  it("converts '!!' to review (all punctuation)", () => {
    const result = applyGuards(makeDraft({ sourceText: "!!" }), "!!", NOW);
    expect("type" in result).toBe(false);
  });

  it("converts empty string to review", () => {
    const result = applyGuards(makeDraft({ sourceText: "" }), "", NOW);
    expect("type" in result).toBe(false);
  });

  it("does NOT convert single letter 'A' to review", () => {
    const result = applyGuards(makeDraft({ sourceText: "A" }), "A", NOW);
    expect("type" in result).toBe(true);
  });

  it("does NOT convert normal text to review", () => {
    const result = applyGuards(makeDraft({ sourceText: "Buy milk" }), "Buy milk", NOW);
    expect("type" in result).toBe(true);
  });
});

// ── Guard 2: routine signals ───────────────────────────────────────────────────

describe("applyGuards — guard 2 (routine signals)", () => {
  it("'daily' → routine with recurrence and existing time preserved", () => {
    const draft = makeDraft({ type: "task", time: "05:30" });
    const result = applyGuards(draft, "Pray Fajr daily at 5:30am", NOW);
    expect("type" in result).toBe(true);
    const d = result as DraftItem;
    expect(d.type).toBe("routine");
    expect(d.recurrence).toBe("daily");
  });

  it("'every day' → routine", () => {
    const result = applyGuards(makeDraft(), "Go for a walk every day", NOW);
    expect((result as DraftItem).type).toBe("routine");
    expect((result as DraftItem).recurrence).toBe("daily");
  });

  it("'each morning' → routine", () => {
    const result = applyGuards(makeDraft(), "Read Quran each morning", NOW);
    expect((result as DraftItem).type).toBe("routine");
  });

  it("'every morning' → routine", () => {
    const result = applyGuards(makeDraft(), "Meditate every morning for 10 mins", NOW);
    expect((result as DraftItem).type).toBe("routine");
  });

  it("routine signal extracts duration from source text", () => {
    const result = applyGuards(makeDraft(), "Meditate every morning for 10 mins", NOW) as DraftItem;
    expect(result.durationMin).toBe(10);
  });

  it("'every Friday' → routine", () => {
    const result = applyGuards(makeDraft(), "Team retrospective every Friday at 3pm", NOW);
    expect((result as DraftItem).type).toBe("routine");
  });

  it("'every evening' → routine", () => {
    const result = applyGuards(makeDraft(), "Review notes every evening", NOW);
    expect((result as DraftItem).type).toBe("routine");
  });

  it("routine signal removes date and startTime fields", () => {
    const draft = makeDraft({
      type: "event",
      date: "2026-12-15",
      startTime: "09:00",
      dueDate: "2026-12-15",
    });
    const result = applyGuards(draft, "Pray daily", NOW) as DraftItem;
    expect(result.date).toBeUndefined();
    expect(result.startTime).toBeUndefined();
    expect(result.dueDate).toBeUndefined();
  });

  it("routine signal extracts time from source into tm", () => {
    const result = applyGuards(makeDraft(), "Team standup daily at 9am", NOW) as DraftItem;
    expect(result.type).toBe("routine");
    expect(result.time).toBe("09:00");
  });
});

// ── Guard 3: list-item signals ────────────────────────────────────────────────

describe("applyGuards — guard 3 (list-item signals)", () => {
  it("'Buy X' → list_item + Shopping", () => {
    const result = applyGuards(makeDraft(), "Buy milk", NOW) as DraftItem;
    expect(result.type).toBe("list_item");
    expect(result.listName).toBe("Shopping");
    expect(result.category).toBe("shopping");
  });

  it("'Get X from the shop' → list_item", () => {
    const result = applyGuards(makeDraft(), "Get eggs from the shop", NOW) as DraftItem;
    expect(result.type).toBe("list_item");
    expect(result.listName).toBe("Shopping");
  });

  it("'Get X from the market' → list_item", () => {
    const result = applyGuards(makeDraft(), "Get some fruit and veggies from the market", NOW) as DraftItem;
    expect(result.type).toBe("list_item");
    expect(result.category).toBe("shopping");
  });

  it("'Pick up X from the store' → list_item", () => {
    const result = applyGuards(makeDraft(), "Pick up bread from the store", NOW) as DraftItem;
    expect(result.type).toBe("list_item");
  });

  it("list_item signal removes date fields", () => {
    const draft = makeDraft({ date: "2026-12-15", dueDate: "2026-12-15" });
    const result = applyGuards(draft, "Buy milk", NOW) as DraftItem;
    expect(result.date).toBeUndefined();
    expect(result.dueDate).toBeUndefined();
  });

  it("preserves existing listName if model already output one", () => {
    const draft = makeDraft({ listName: "Groceries" });
    const result = applyGuards(draft, "Buy coffee", NOW) as DraftItem;
    // Guard respects model's list name
    expect(result.listName).toBe("Groceries");
  });
});

// ── Guard 4: clock time + date word → event ────────────────────────────────────

describe("applyGuards — guard 4 (time + date → event)", () => {
  it("'today at 14:00' → event with today's date and startTime", () => {
    const result = applyGuards(makeDraft({ type: "task" }), "Team call today at 14:00", NOW) as DraftItem;
    expect(result.type).toBe("event");
    expect(result.date).toBe("2026-12-10"); // NOW is 2026-12-10
    expect(result.startTime).toBe("14:00");
  });

  it("'tonight at 8 PM' → event", () => {
    const result = applyGuards(makeDraft(), "Doctor tonight at 8 PM", NOW) as DraftItem;
    expect(result.type).toBe("event");
    expect(result.date).toBe("2026-12-10");
    expect(result.startTime).toBe("20:00");
  });

  it("'Monday at 7pm' → event with resolved Monday", () => {
    const result = applyGuards(makeDraft(), "Dinner on Monday at 7pm", NOW) as DraftItem;
    expect(result.type).toBe("event");
    expect(result.date).toBeDefined();
    expect(result.startTime).toBe("19:00");
  });

  it("event guard removes dueDate and routine time", () => {
    const draft = makeDraft({ type: "task", dueDate: "2026-12-20", time: "08:00" });
    const result = applyGuards(draft, "Call today at 10am", NOW) as DraftItem;
    expect(result.dueDate).toBeUndefined();
    expect(result.time).toBeUndefined();
    expect(result.startTime).toBe("10:00");
  });
});

// ── Guard 5: clock time, no date → review with suggestion ─────────────────────

describe("applyGuards — guard 5 (time, no date → review with suggestion)", () => {
  it("'at 3pm' with no date word → review", () => {
    const result = applyGuards(makeDraft(), "Call John at 3pm", NOW);
    expect("type" in result).toBe(false);
    const nr = result as { reason: string; suggestion?: unknown };
    expect(nr.reason).toMatch(/time.*no date/i);
  });

  it("review includes suggestion with today's date and startTime", () => {
    const result = applyGuards(makeDraft(), "Call John at 3pm", NOW) as {
      sourceText: string;
      suggestion?: { type: string; date: string; startTime: string; uncertain: boolean };
    };
    expect(result.suggestion).toBeDefined();
    expect(result.suggestion!.type).toBe("event");
    expect(result.suggestion!.date).toBe("2026-12-10");
    expect(result.suggestion!.startTime).toBe("15:00");
    expect(result.suggestion!.uncertain).toBe(true);
  });

  it("review suggestion is NOT added when no time exists", () => {
    // Plain task with no time → goes through guards 6-8, not guard 5
    const result = applyGuards(makeDraft({ type: "task" }), "Reply to emails", NOW);
    expect("type" in result).toBe(true); // draft, not review
  });
});

// ── Guard 6: event without clock time → task ──────────────────────────────────

describe("applyGuards — guard 6 (event without time → task)", () => {
  it("event with no clock time → task", () => {
    const draft = makeDraft({ type: "event", date: "2026-12-15", startTime: undefined });
    const result = applyGuards(draft, "Doctor appointment on Thursday", NOW) as DraftItem;
    expect(result.type).toBe("task");
  });

  it("event demoted to task preserves date as dueDate", () => {
    const draft = makeDraft({ type: "event", date: "2026-12-18", startTime: undefined });
    const result = applyGuards(draft, "Doctor appointment on Thursday", NOW) as DraftItem;
    expect(result.dueDate).toBeTruthy();
    expect(result.date).toBeUndefined();
    expect(result.startTime).toBeUndefined();
  });

  it("event WITH a clock time is NOT demoted (guard 4 fires first)", () => {
    // Guard 4 fires before guard 6 — time+date stays as event
    const result = applyGuards(makeDraft(), "Doctor tonight at 8 PM", NOW) as DraftItem;
    expect(result.type).toBe("event");
  });
});

// ── Guard 7: fill missing duration, dueDate, condition, dependency ─────────────

describe("applyGuards — guard 7 (fill missing optional fields)", () => {
  it("adds durationMin when missing and source has 'for N hours'", () => {
    const draft = makeDraft({ type: "task" });
    const result = applyGuards(draft, "Work on report for 2 hours", NOW) as DraftItem;
    expect(result.durationMin).toBe(120);
  });

  it("does NOT overwrite existing durationMin", () => {
    const draft = makeDraft({ type: "task", durationMin: 90 });
    const result = applyGuards(draft, "Work on report for 2 hours", NOW) as DraftItem;
    expect(result.durationMin).toBe(90);
  });

  it("adds dueDate for task when date word found and dueDate is missing", () => {
    const draft = makeDraft({ type: "task" });
    const result = applyGuards(draft, "Submit essay on Monday", NOW) as DraftItem;
    expect(result.dueDate).toBeDefined();
  });

  it("does NOT overwrite existing dueDate", () => {
    const draft = makeDraft({ type: "task", dueDate: "2026-12-18" });
    const result = applyGuards(draft, "Submit essay on Monday", NOW) as DraftItem;
    expect(result.dueDate).toBe("2026-12-18");
  });

  it("fills condition from 'only if Y' pattern when missing", () => {
    const draft = makeDraft({ type: "task" });
    const result = applyGuards(draft, "Go to the gym only if it's open", NOW) as DraftItem;
    expect(result.condition).toBeDefined();
    expect(result.condition!.text).toBe("it's open");
  });

  it("fills condition from 'if Y' at end when missing", () => {
    const draft = makeDraft({ type: "task" });
    const result = applyGuards(draft, "Call the doctor if I feel worse", NOW) as DraftItem;
    expect(result.condition).toBeDefined();
    expect(result.condition!.text).toBe("I feel worse");
  });

  it("does NOT overwrite existing condition", () => {
    const existing = { text: "AI found condition", status: "unresolved" as const };
    const draft = makeDraft({ type: "task", condition: existing });
    const result = applyGuards(draft, "Call the doctor if I feel worse", NOW) as DraftItem;
    expect(result.condition!.text).toBe("AI found condition");
  });

  it("fills dependency from 'after X' when missing", () => {
    const draft = makeDraft({ type: "task" });
    const result = applyGuards(draft, "Start studying after class", NOW) as DraftItem;
    expect(result.dependency).toBeDefined();
    expect(result.dependency!.text).toBe("class");
  });

  it("does NOT overwrite existing dependency", () => {
    const existing = { text: "AI found dep" };
    const draft = makeDraft({ type: "task", dependency: existing });
    const result = applyGuards(draft, "Start studying after class", NOW) as DraftItem;
    expect(result.dependency!.text).toBe("AI found dep");
  });
});

// ── Guard 8: fill missing category ────────────────────────────────────────────

describe("applyGuards — guard 8 (fill missing category)", () => {
  it("adds category from keywords when model missed it", () => {
    const draft = makeDraft({ type: "task", category: undefined });
    const result = applyGuards(draft, "Reply to emails", NOW) as DraftItem;
    expect(result.category).toBe("work");
  });

  it("falls back to 'other' when no keyword matches", () => {
    const draft = makeDraft({ type: "task", category: undefined });
    const result = applyGuards(draft, "xyzzy frobnicate", NOW) as DraftItem;
    expect(result.category).toBe("other");
  });

  it("does NOT overwrite a category the model already provided", () => {
    const draft = makeDraft({ type: "task", category: "work" });
    // source has no keywords
    const result = applyGuards(draft, "xyzzy frobnicate", NOW) as DraftItem;
    expect(result.category).toBe("work");
  });
});

// ── Integration: origin and sourceText are always preserved ───────────────────

describe("applyGuards — field preservation", () => {
  it("preserves origin:ai through all guard modifications", () => {
    const draft = makeDraft({ origin: "ai", type: "task" });
    const result = applyGuards(draft, "Buy milk", NOW) as DraftItem;
    expect(result.origin).toBe("ai");
  });

  it("NeedsReview output has sourceText set to the source", () => {
    const result = applyGuards(makeDraft({ sourceText: "?" }), "?", NOW);
    expect("type" in result).toBe(false);
    expect((result as { sourceText: string }).sourceText).toBe("?");
  });
});
