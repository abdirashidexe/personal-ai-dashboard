import { describe, it, expect } from "vitest";
import { isOverdue, routinesDueToday, bucketTodayTasks } from "@/lib/today";
import type { Item, RoutineCompletion } from "@/lib/schemas";

const TODAY = "2024-11-20";
const YESTERDAY = "2024-11-19";
const TOMORROW = "2024-11-21";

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

// ---- bucketTodayTasks ----
describe("bucketTodayTasks", () => {
  it("places an overdue task in priorities", () => {
    const task = makeTask({ id: "o1", dueDate: YESTERDAY });
    const { priorities, todo, inProgress } = bucketTodayTasks([task], TODAY);
    expect(priorities.map((i) => i.id)).toContain("o1");
    expect(todo.map((i) => i.id)).not.toContain("o1");
    expect(inProgress.map((i) => i.id)).not.toContain("o1");
  });

  it("places a high-priority task in priorities", () => {
    const task = makeTask({ id: "h1", priority: "high" });
    const { priorities } = bucketTodayTasks([task], TODAY);
    expect(priorities.map((i) => i.id)).toContain("h1");
  });

  it("places a due-today task (non-priority) in todo", () => {
    const task = makeTask({ id: "d1", dueDate: TODAY });
    const { todo } = bucketTodayTasks([task], TODAY);
    expect(todo.map((i) => i.id)).toContain("d1");
  });

  it("places an undated task in todo", () => {
    const task = makeTask({ id: "u1" });
    const { todo } = bucketTodayTasks([task], TODAY);
    expect(todo.map((i) => i.id)).toContain("u1");
  });

  it("hides future-dated tasks and counts them", () => {
    const task = makeTask({ id: "f1", dueDate: TOMORROW });
    const { todo, priorities, futureCount } = bucketTodayTasks([task], TODAY);
    expect(todo.map((i) => i.id)).not.toContain("f1");
    expect(priorities.map((i) => i.id)).not.toContain("f1");
    expect(futureCount).toBe(1);
  });

  it("places an in_progress task in inProgress regardless of due date", () => {
    const task = makeTask({ id: "ip1", status: "in_progress", dueDate: TODAY } as Item);
    const { inProgress, todo, priorities } = bucketTodayTasks([task], TODAY);
    expect(inProgress.map((i) => i.id)).toContain("ip1");
    expect(todo.map((i) => i.id)).not.toContain("ip1");
    expect(priorities.map((i) => i.id)).not.toContain("ip1");
  });

  it("excludes unresolved conditional tasks from todo and priorities", () => {
    const task = makeTask({
      id: "c1",
      condition: { text: "gym open", status: "unresolved" },
    });
    const { todo, priorities } = bucketTodayTasks([task], TODAY);
    expect(todo.map((i) => i.id)).not.toContain("c1");
    expect(priorities.map((i) => i.id)).not.toContain("c1");
  });

  it("does not count in_progress tasks in futureCount", () => {
    const task = makeTask({ id: "ipf1", status: "in_progress", dueDate: TOMORROW } as Item);
    const { futureCount } = bucketTodayTasks([task], TODAY);
    expect(futureCount).toBe(0);
  });
});

