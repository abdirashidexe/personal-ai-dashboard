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
// TODAY is Wednesday 2024-11-20; weeks start on Sunday, so this week ends
// Sat 2024-11-23 and next week runs Sun 2024-11-24 to Sat 2024-11-30.
describe("bucketTodayTasks", () => {
  function groupOf(task: Item, today = TODAY) {
    return bucketTodayTasks([task], today).todo.find((g) =>
      g.items.some((i) => i.id === task.id)
    )?.key;
  }

  it("orders groups from overdue down to someday", () => {
    const tasks = [
      makeTask({ id: "someday" }),
      makeTask({ id: "later", dueDate: "2024-12-05" }),
      makeTask({ id: "nextWeek", dueDate: "2024-11-26" }),
      makeTask({ id: "thisWeek", dueDate: "2024-11-22" }),
      makeTask({ id: "tomorrow", dueDate: TOMORROW }),
      makeTask({ id: "today", dueDate: TODAY }),
      makeTask({ id: "overdue", dueDate: YESTERDAY }),
    ];
    const { todo } = bucketTodayTasks(tasks, TODAY);
    expect(todo.map((g) => g.key)).toEqual([
      "overdue",
      "today",
      "tomorrow",
      "thisWeek",
      "nextWeek",
      "later",
      "someday",
    ]);
    expect(todo.map((g) => g.items.map((i) => i.id))).toEqual(
      todo.map((g) => [g.key])
    );
  });

  it("leaves out empty groups", () => {
    const { todo } = bucketTodayTasks([makeTask({ id: "u1" })], TODAY);
    expect(todo.map((g) => g.key)).toEqual(["someday"]);
    expect(todo[0].label).toBe("Someday");
  });

  it("splits this week and next week on Sunday", () => {
    expect(groupOf(makeTask({ dueDate: "2024-11-23" }))).toBe("thisWeek");
    expect(groupOf(makeTask({ dueDate: "2024-11-24" }))).toBe("nextWeek");
    expect(groupOf(makeTask({ dueDate: "2024-11-30" }))).toBe("nextWeek");
    expect(groupOf(makeTask({ dueDate: "2024-12-01" }))).toBe("later");
  });

  it("puts tomorrow in Tomorrow even when tomorrow starts next week", () => {
    const saturday = "2024-11-23";
    expect(groupOf(makeTask({ dueDate: "2024-11-24" }), saturday)).toBe("tomorrow");
  });

  it("sorts within a group by due date, then by creation time", () => {
    const tasks = [
      makeTask({ id: "late", dueDate: "2024-11-30", createdAt: "2024-11-01T00:00:00.000Z" }),
      makeTask({ id: "newer", dueDate: "2024-11-25", createdAt: "2024-11-19T00:00:00.000Z" }),
      makeTask({ id: "older", dueDate: "2024-11-25", createdAt: "2024-11-18T00:00:00.000Z" }),
    ];
    const [nextWeek] = bucketTodayTasks(tasks, TODAY).todo;
    expect(nextWeek.items.map((i) => i.id)).toEqual(["older", "newer", "late"]);
  });

  it("does not rank high-priority tasks ahead of their date", () => {
    expect(groupOf(makeTask({ priority: "high" }))).toBe("someday");
  });

  it("places an in_progress task in inProgress regardless of due date", () => {
    const task = makeTask({ id: "ip1", status: "in_progress", dueDate: TODAY });
    const { inProgress, todo } = bucketTodayTasks([task], TODAY);
    expect(inProgress.map((i) => i.id)).toEqual(["ip1"]);
    expect(todo).toHaveLength(0);
  });

  it("moves tasks with an unresolved condition to waiting", () => {
    const task = makeTask({
      id: "c1",
      condition: { text: "gym open", status: "unresolved" },
    });
    const { todo, waiting } = bucketTodayTasks([task], TODAY);
    expect(waiting.map((i) => i.id)).toEqual(["c1"]);
    expect(todo).toHaveLength(0);
  });

  it("lists an activated conditional task by date, never as overdue", () => {
    const task = makeTask({
      id: "c2",
      dueDate: YESTERDAY,
      condition: { text: "gym open", status: "active" },
    });
    const { waiting } = bucketTodayTasks([task], TODAY);
    expect(waiting).toHaveLength(0);
    expect(groupOf(task)).toBe("today");
  });

  it("ignores events and routines", () => {
    const event = makeTask({ id: "e1", type: "event", date: TODAY });
    const { todo, inProgress, waiting } = bucketTodayTasks([event, makeRoutine()], TODAY);
    expect(todo).toHaveLength(0);
    expect(inProgress).toHaveLength(0);
    expect(waiting).toHaveLength(0);
  });
});

