import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  addDays,
  addWeeks,
  addMonths,
  addYears,
  format,
  isWithinInterval,
} from "date-fns";
import type { FocusSession } from "@/lib/schemas";

// ---------------------------------------------------------------------------
// Elapsed time
// ---------------------------------------------------------------------------

/** Current elapsed milliseconds for a session (live if running). */
export function elapsedMs(session: FocusSession, now: Date = new Date()): number {
  if (session.status === "finished") {
    return session.durationMs ?? session.accumulatedMs;
  }
  const live =
    session.runningSince != null
      ? Math.max(0, now.getTime() - new Date(session.runningSince).getTime())
      : 0;
  return session.accumulatedMs + live;
}

// ---------------------------------------------------------------------------
// Duration formatting
// ---------------------------------------------------------------------------

/** Format milliseconds as h:mm:ss for the live stopwatch. */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  return `${hours}:${mm}:${ss}`;
}

/** Format milliseconds as "Xh Ym" for bold totals. Zero shows "0m". */
export function formatTotal(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

// ---------------------------------------------------------------------------
// Period ranges
// ---------------------------------------------------------------------------

export type Period = "all" | "year" | "month" | "week" | "day";

export interface PeriodRange {
  start: Date;
  end: Date;
}

/**
 * Returns the start and end Date boundaries for the given period anchored to
 * `anchor`. Weeks start on Sunday (weekStartsOn: 0).
 * Returns null for period "all".
 */
export function periodRange(period: Period, anchor: Date): PeriodRange | null {
  switch (period) {
    case "all":
      return null;
    case "year":
      return {
        start: startOfYear(anchor),
        end: endOfYear(anchor),
      };
    case "month":
      return {
        start: startOfMonth(anchor),
        end: endOfMonth(anchor),
      };
    case "week":
      return {
        start: startOfWeek(anchor, { weekStartsOn: 0 }),
        end: endOfWeek(anchor, { weekStartsOn: 0 }),
      };
    case "day":
      return {
        start: startOfDay(anchor),
        end: endOfDay(anchor),
      };
  }
}

/**
 * Shift the anchor date forward (+1) or backward (-1) by one period unit.
 */
export function shiftAnchor(period: Period, anchor: Date, dir: 1 | -1): Date {
  switch (period) {
    case "all":
      return anchor;
    case "year":
      return addYears(anchor, dir);
    case "month":
      return addMonths(anchor, dir);
    case "week":
      return addWeeks(anchor, dir);
    case "day":
      return addDays(anchor, dir);
  }
}

/** Human-readable label for the current period window. */
export function periodLabel(period: Period, anchor: Date): string {
  switch (period) {
    case "all":
      return "All time";
    case "year":
      return format(anchor, "yyyy");
    case "month":
      return format(anchor, "MMMM yyyy");
    case "week": {
      const range = periodRange("week", anchor)!;
      return `Week of ${format(range.start, "MMM d, yyyy")}`;
    }
    case "day":
      return format(anchor, "EEE, MMM d, yyyy");
  }
}

// ---------------------------------------------------------------------------
// Filtering and totals
// ---------------------------------------------------------------------------

/**
 * Filter finished sessions to those whose `startedAt` falls within the period
 * anchored at `anchor`. If period is "all", returns all.
 */
export function filterSessions(
  sessions: FocusSession[],
  period: Period,
  anchor: Date
): FocusSession[] {
  const range = periodRange(period, anchor);
  if (!range) return sessions;
  return sessions.filter((s) => {
    const started = new Date(s.startedAt);
    return isWithinInterval(started, { start: range.start, end: range.end });
  });
}

/** Sum durationMs of finished sessions. */
export function totalMs(sessions: FocusSession[]): number {
  return sessions.reduce((acc, s) => acc + (s.durationMs ?? 0), 0);
}

/**
 * Group finished sessions by the calendar date string (YYYY-MM-DD) of their
 * startedAt timestamp, in reverse-chronological order.
 */
export function groupByDay(
  sessions: FocusSession[]
): Array<{ dateKey: string; sessions: FocusSession[] }> {
  const map = new Map<string, FocusSession[]>();
  for (const s of sessions) {
    const key = format(new Date(s.startedAt), "yyyy-MM-dd");
    const arr = map.get(key) ?? [];
    arr.push(s);
    map.set(key, arr);
  }
  // Sort days newest first
  const sortedKeys = Array.from(map.keys()).sort((a, b) => (a < b ? 1 : -1));
  return sortedKeys.map((dateKey) => ({
    dateKey,
    // Within each day, newest first
    sessions: (map.get(dateKey) ?? []).sort((a, b) =>
      a.startedAt < b.startedAt ? 1 : -1
    ),
  }));
}
