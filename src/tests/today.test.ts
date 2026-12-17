import { describe, it, expect } from "vitest";
import { isOverdue, routinesDueToday, suggestNextAction, suggestionReason } from "@/lib/today";
import type { Item, RoutineCompletion } from "@/lib/schemas";

const TODAY = "2024-11-20";
const YESTERDAY = "2024-11-19";
const TOMORROW = "2024-11-21";
const NOW = new Date("2024-11-20T10:00:00");

function makeTask(overrides: Partial<Item> = {}): Item {
  return {
    id: "t1",
    type: "task",
    title: "Test task",
    status: "open",
    sourceText: "Test task",
    createdAt: "2024-11-19T08:00:00.000Z",
    updatedAt: "2024-11-19T08:00:00.000Z",
    ...overrides,
  };
}

function makeRoutine(overrides: Partial<Item> = {}): Item {
  return {
    id: "r1",
    type: "routine",
    title: "Daily routine",
    status: "open",
    recurrence: "daily",
    sourceText: "Daily routine",
    createdAt: "2024-11-19T08:00:00.000Z",
    updatedAt: "2024-11-19T08:00:00.000Z",
    ...overrides,
  };
}

// ---- isOverdue ----
describe("isOverdue", () => {
  it("returns false for a task with no dueDate", () => {
    expect(isOverdue(makeTask(), TODAY)).toBe(false);
  });

  it("returns false for a done task even with past dueDate", () => {
    expect(isOverdue(makeTask({ dueDate: YESTERDAY, status: "done" }), TODAY)).toBe(false);
  });

  it("returns true for an open task with dueDate before today", () => {
    expect(isOverdue(makeTask({ dueDate: YESTERDAY }), TODAY)).toBe(true);
  });

  it("returns false for an open task with dueDate = today", () => {
    expect(isOverdue(makeTask({ dueDate: TODAY }), TODAY)).toBe(false);
  });

  it("returns false for an open task with dueDate in the future", () => {
    expect(isOverdue(makeTask({ dueDate: TOMORROW }), TODAY)).toBe(false);
  });

  it("NEVER marks a conditional task as overdue, even with past dueDate", () => {
    const conditionalTask = makeTask({
      dueDate: YESTERDAY,
      condition: { text: "gym is open", status: "unresolved" },
    });
    expect(isOverdue(conditionalTask, TODAY)).toBe(false);
  });

  it("returns false for a routine (routines are never overdue)", () => {
    expect(isOverdue(makeRoutine({ dueDate: YESTERDAY } as Item), TODAY)).toBe(false);
  });

  it("returns false for an event (events are never overdue)", () => {
    const event = makeTask({ type: "event", dueDate: YESTERDAY, date: YESTERDAY } as Item);
    expect(isOverdue(event, TODAY)).toBe(false);
  });
});

// ---- routinesDueToday ----
describe("routinesDueToday", () => {
  it("returns open daily routines not completed today", () => {
    const routine = makeRoutine();
    const result = routinesDueToday([routine], [], TODAY);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("r1");
  });

  it("excludes a routine already completed today", () => {
    const routine = makeRoutine();
    const completion: RoutineCompletion = { id: "c1", itemId: "r1", date: TODAY };
    const result = routinesDueToday([routine], [completion], TODAY);
    expect(result).toHaveLength(0);
  });

  it("includes a routine completed on a different date", () => {
    const routine = makeRoutine();
    const completion: RoutineCompletion = { id: "c1", itemId: "r1", date: YESTERDAY };
    const result = routinesDueToday([routine], [completion], TODAY);
    expect(result).toHaveLength(1);
  });

  it("excludes done routines", () => {
    const routine = makeRoutine({ status: "done" });
    const result = routinesDueToday([routine], [], TODAY);
    expect(result).toHaveLength(0);
  });

  it("excludes non-daily routines (v0: only daily supported)", () => {
    // A routine without recurrence: "daily" should be excluded
    const routine = { ...makeRoutine(), recurrence: undefined };
    const result = routinesDueToday([routine as Item], [], TODAY);
    expect(result).toHaveLength(0);
  });

  it("excludes task items (only routines)", () => {
    const task = makeTask({ id: "t2", dueDate: TODAY });
    const result = routinesDueToday([task], [], TODAY);
    expect(result).toHaveLength(0);
  });
});

// ---- suggestNextAction ----
describe("suggestNextAction", () => {
  it("returns null when there are no tasks", () => {
    expect(suggestNextAction([], TODAY, NOW, new Set())).toBeNull();
  });

  it("returns null when all tasks are dismissed", () => {
    const task = makeTask({ id: "t1" });
    expect(suggestNextAction([task], TODAY, NOW, new Set(["t1"]))).toBeNull();
  });

  it("prefers due-today task over undated task", () => {
    const dueToday = makeTask({ id: "due", dueDate: TODAY });
    const undated = makeTask({ id: "undated" });
    const suggestion = suggestNextAction([undated, dueToday], TODAY, NOW, new Set());
    expect(suggestion?.id).toBe("due");
  });

  it("prefers high-priority over normal", () => {
    const normal = makeTask({ id: "normal" });
    const high = makeTask({ id: "high", priority: "high" });
    const suggestion = suggestNextAction([normal, high], TODAY, NOW, new Set());
    expect(suggestion?.id).toBe("high");
  });

  it("excludes unresolved conditional tasks", () => {
    const conditional = makeTask({
      id: "cond",
      condition: { text: "gym open", status: "unresolved" },
    });
    const plain = makeTask({ id: "plain" });
    const suggestion = suggestNextAction([conditional, plain], TODAY, NOW, new Set());
    expect(suggestion?.id).toBe("plain");
  });

  it("excludes done tasks", () => {
    const done = makeTask({ id: "done", status: "done" });
    const open = makeTask({ id: "open" });
    const suggestion = suggestNextAction([done, open], TODAY, NOW, new Set());
    expect(suggestion?.id).toBe("open");
  });
});

// ---- suggestionReason ----
describe("suggestionReason", () => {
  it("returns 'Due today' for a task due today", () => {
    const task = makeTask({ dueDate: TODAY });
    expect(suggestionReason(task, TODAY, NOW)).toBe("Due today");
  });

  it("includes duration when set alongside Due today", () => {
    const task = makeTask({ dueDate: TODAY, durationMin: 30 });
    expect(suggestionReason(task, TODAY, NOW)).toBe("Due today · 30 min");
  });

  it("returns 'Overdue' for a task with a past due date", () => {
    const task = makeTask({ dueDate: YESTERDAY });
    expect(suggestionReason(task, TODAY, NOW)).toBe("Overdue");
  });

  it("includes duration alongside Overdue", () => {
    const task = makeTask({ dueDate: YESTERDAY, durationMin: 20 });
    expect(suggestionReason(task, TODAY, NOW)).toBe("Overdue · 20 min");
  });

  it("returns 'High priority' for a high-priority task with no due date", () => {
    const task = makeTask({ priority: "high" });
    expect(suggestionReason(task, TODAY, NOW)).toBe("High priority");
  });

  it("returns 'Quick win · <n> min' for a short undated task with no priority label", () => {
    const task = makeTask({ durationMin: 10 });
    expect(suggestionReason(task, TODAY, NOW)).toBe("Quick win · 10 min");
  });

  it("does NOT prefix 'Quick win' when Due today is already set", () => {
    const task = makeTask({ dueDate: TODAY, durationMin: 10 });
    expect(suggestionReason(task, TODAY, NOW)).toBe("Due today · 10 min");
  });

  it("returns 'Next on your list' as fallback when nothing else applies", () => {
    const task = makeTask();
    expect(suggestionReason(task, TODAY, NOW)).toBe("Next on your list");
  });
});
