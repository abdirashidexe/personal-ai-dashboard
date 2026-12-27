import { addDays, endOfWeek, format, parseISO } from "date-fns";
import type { Item, RoutineCompletion } from "@/lib/schemas";

// ---- Types ----
export type TodoGroupKey =
  | "overdue"
  | "today"
  | "tomorrow"
  | "thisWeek"
  | "nextWeek"
  | "later"
  | "someday";

export interface TodoGroup {
  key: TodoGroupKey;
  label: string;
  items: Item[];
}

export interface TodayBuckets {
  /** Open tasks grouped by due date, soonest first. Empty groups are left out. */
  todo: TodoGroup[];
  /** Tasks currently in progress. */
  inProgress: Item[];
  /** Open tasks still waiting on an unresolved condition. */
  waiting: Item[];
}

const TODO_GROUPS: { key: TodoGroupKey; label: string }[] = [
  { key: "overdue", label: "Overdue" },
  { key: "today", label: "Today" },
  { key: "tomorrow", label: "Tomorrow" },
  { key: "thisWeek", label: "This week" },
  { key: "nextWeek", label: "Next week" },
  { key: "later", label: "Later" },
  { key: "someday", label: "Someday" },
];

const ymd = (d: Date) => format(d, "yyyy-MM-dd");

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
 * Splits items into the Today board: a date-ranked To do list, In progress,
 * and tasks waiting on a condition. Weeks start on Sunday.
 * Input should be open + in_progress items (i.e. from useOpenItems).
 */
export function bucketTodayTasks(items: Item[], today: string): TodayBuckets {
  const tasks = items.filter((i) => i.type === "task");

  const inProgress = tasks.filter((i) => i.status === "in_progress");

  const open = tasks.filter((i) => i.status === "open");
  const waiting = open.filter((i) => i.condition?.status === "unresolved");
  const actionable = open
    .filter((i) => i.condition?.status !== "unresolved")
    .sort(
      (a, b) =>
        (a.dueDate ?? "").localeCompare(b.dueDate ?? "") ||
        a.createdAt.localeCompare(b.createdAt)
    );

  const now = parseISO(today);
  const tomorrow = ymd(addDays(now, 1));
  const endOfThisWeek = endOfWeek(now, { weekStartsOn: 0 });
  const lastDayThisWeek = ymd(endOfThisWeek);
  const lastDayNextWeek = ymd(addDays(endOfThisWeek, 7));

  function groupFor(item: Item): TodoGroupKey {
    if (!item.dueDate) return "someday";
    if (isOverdue(item, today)) return "overdue";
    if (item.dueDate <= today) return "today";
    if (item.dueDate === tomorrow) return "tomorrow";
    if (item.dueDate <= lastDayThisWeek) return "thisWeek";
    if (item.dueDate <= lastDayNextWeek) return "nextWeek";
    return "later";
  }

  const todo = TODO_GROUPS.map(({ key, label }) => ({
    key,
    label,
    items: actionable.filter((i) => groupFor(i) === key),
  })).filter((group) => group.items.length > 0);

  return { todo, inProgress, waiting };
}
