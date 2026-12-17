import type { Item, RoutineCompletion } from "@/lib/schemas";

// ---- Types ----
export interface TodayBuckets {
  /** Open tasks that are overdue or high-priority (shown at top). */
  priorities: Item[];
  /** Other open tasks visible today (due today or undated, non-priority, non-conditional). */
  todo: Item[];
  /** Tasks currently in progress. */
  inProgress: Item[];
  /** Count of open tasks with a future due date (not shown today). */
  futureCount: number;
}

/**
 * Returns true if the item is a non-done task with a dueDate in the past.
 * Undated items and conditional items are NEVER overdue.
 */
export function isOverdue(item: Item, today: string): boolean {
  if (item.status === "done") return false;
  if (item.type !== "task") return false;
  if (!item.dueDate) return false;
  if (item.condition) return false; // Conditional tasks are never overdue
  return item.dueDate < today;
}

/**
 * Returns open daily routines that are due today and not yet completed.
 */
export function routinesDueToday(
  items: Item[],
  completions: RoutineCompletion[],
  today: string
): Item[] {
  const completedIds = new Set(
    completions.filter((c) => c.date === today).map((c) => c.itemId)
  );

  return items.filter(
    (item) =>
      item.type === "routine" &&
      item.status === "open" &&
      item.recurrence === "daily" &&
      !completedIds.has(item.id)
  );
}

/**
 * Splits items into the four board buckets for the Today page.
 * Input should be open + in_progress items (i.e. from useOpenItems).
 */
export function bucketTodayTasks(items: Item[], today: string): TodayBuckets {
  const tasks = items.filter((i) => i.type === "task");

  // Future-dated OPEN tasks (not shown today, counted for the footnote)
  const futureCount = tasks.filter(
    (i) => i.status === "open" && i.dueDate && i.dueDate > today
  ).length;

  // In progress: regardless of due date
  const inProgress = tasks.filter((i) => i.status === "in_progress");

  // Open tasks eligible to show today
  const openVisible = tasks.filter(
    (i) =>
      i.status === "open" &&
      // Unresolved conditional tasks live in Inbox, not the board
      !(i.condition && i.condition.status === "unresolved") &&
      // Future-dated tasks are hidden until their day
      !(i.dueDate && i.dueDate > today)
  );

  const priorities = openVisible.filter(
    (i) => isOverdue(i, today) || i.priority === "high"
  );

  const priorityIds = new Set(priorities.map((i) => i.id));
  const todo = openVisible.filter((i) => !priorityIds.has(i.id));

  return { priorities, todo, inProgress, futureCount };
}

