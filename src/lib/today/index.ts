// date-fns used indirectly via type checks only
import type { Item, RoutineCompletion } from "@/lib/schemas";

/**
 * Returns true if the item is an open task with a dueDate in the past.
 * Undated items and conditional items are NEVER overdue.
 */
export function isOverdue(item: Item, today: string): boolean {
  if (item.status !== "open") return false;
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
 * Deterministic suggestion ranking for "Suggested next action".
 * Order:
 * 1. Tasks whose duration fits before the next upcoming event (if one exists today).
 * 2. Tasks due today.
 * 3. Priority high.
 * 4. Shorter duration first.
 * 5. createdAt as tiebreak.
 */
export function suggestNextAction(
  items: Item[],
  today: string,
  now: Date,
  dismissedIds: Set<string>
): Item | null {
  const candidates = items.filter(
    (item) =>
      item.type === "task" &&
      item.status === "open" &&
      !dismissedIds.has(item.id) &&
      // Conditional unresolved items are excluded
      !(item.condition && item.condition.status === "unresolved")
  );

  if (candidates.length === 0) return null;

  // Find the next upcoming event today
  const todayEvents = items
    .filter(
      (item) =>
        item.type === "event" && item.date === today && item.startTime
    )
    .sort((a, b) => (a.startTime! > b.startTime! ? 1 : -1));

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nextEvent = todayEvents.find((e) => {
    const [h, m] = e.startTime!.split(":").map(Number);
    return h * 60 + m > nowMinutes;
  });

  const minutesUntilNextEvent = nextEvent
    ? (() => {
        const [h, m] = nextEvent.startTime!.split(":").map(Number);
        return h * 60 + m - nowMinutes;
      })()
    : Infinity;

  function score(item: Item): [number, number, number, number, number] {
    const fitsBeforeEvent =
      nextEvent && item.durationMin
        ? item.durationMin <= minutesUntilNextEvent
          ? 0
          : 1
        : 1;
    const dueToday = item.dueDate === today ? 0 : 1;
    const highPriority = item.priority === "high" ? 0 : 1;
    const duration = item.durationMin ?? 9999;
    const created = new Date(item.createdAt).getTime();
    return [fitsBeforeEvent, dueToday, highPriority, duration, created];
  }

  const sorted = [...candidates].sort((a, b) => {
    const sa = score(a);
    const sb = score(b);
    for (let i = 0; i < sa.length; i++) {
      if (sa[i] !== sb[i]) return sa[i] - sb[i];
    }
    return 0;
  });

  return sorted[0] ?? null;
}

/**
 * Returns a specific joined reason string for why this item was suggested.
 * Example: "Due today · 20 min"
 */
export function suggestionReason(item: Item, today: string, now: Date = new Date()): string {
  // Suppress the unused-param warning; now is kept in the signature for future
  // use (e.g. "fits before next event at 3 PM") without breaking callers.
  void now;

  const parts: string[] = [];

  if (item.dueDate && item.dueDate < today) {
    parts.push("Overdue");
  } else if (item.dueDate === today) {
    parts.push("Due today");
  } else if (item.priority === "high") {
    parts.push("High priority");
  } else if (item.durationMin && item.durationMin <= 15) {
    // Only label as "Quick win" when there's no stronger date/priority label.
    parts.push("Quick win");
  }

  if (item.durationMin) {
    parts.push(`${item.durationMin} min`);
  }

  // Fallback: avoid showing nothing
  if (parts.length === 0) {
    parts.push("Next on your list");
  }

  return parts.join(" · ");
}
