import {
  format,
  addDays,
  nextMonday,
  nextTuesday,
  nextWednesday,
  nextThursday,
  nextFriday,
  nextSaturday,
  nextSunday,
  isMonday,
  isTuesday,
  isWednesday,
  isThursday,
  isFriday,
  isSaturday,
  isSunday,
} from "date-fns";

/** Formats a Date as YYYY-MM-DD local */
export function toYMD(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

/**
 * Finds the next occurrence of `weekday` from `from`.
 * If `from` is already that weekday, returns `from`.
 */
function nextOccurrence(
  from: Date,
  checkFn: (d: Date) => boolean,
  nextFn: (d: Date) => Date
): Date {
  return checkFn(from) ? from : nextFn(from);
}

/**
 * Resolves relative date phrases in `text` against `now` (local).
 * Returns `{ date: "YYYY-MM-DD" | undefined, phrase: string | undefined }`.
 * Never invents a date that isn't explicitly referenced.
 */
export function resolveRelativeDate(
  text: string,
  now: Date
): { date: string | undefined; phrase: string | undefined } {
  const lower = text.toLowerCase();

  // tonight / today
  if (/\btonight\b/.test(lower) || /\btoday\b/.test(lower)) {
    const phrase = /\btonight\b/.test(lower) ? "tonight" : "today";
    return { date: toYMD(now), phrase };
  }

  // tomorrow
  if (/\btomorrow\b/.test(lower)) {
    return { date: toYMD(addDays(now, 1)), phrase: "tomorrow" };
  }

  // this weekend → Saturday
  if (/\bthis weekend\b/.test(lower) || /\bweekend\b/.test(lower)) {
    const sat = nextOccurrence(now, isSaturday, nextSaturday);
    return { date: toYMD(sat), phrase: "this weekend" };
  }

  // weekday names
  const weekdays: Array<{
    pattern: RegExp;
    check: (d: Date) => boolean;
    nextFn: (d: Date) => Date;
    name: string;
  }> = [
    { pattern: /\bmonday\b/, check: isMonday, nextFn: nextMonday, name: "Monday" },
    { pattern: /\btuesday\b/, check: isTuesday, nextFn: nextTuesday, name: "Tuesday" },
    { pattern: /\bwednesday\b/, check: isWednesday, nextFn: nextWednesday, name: "Wednesday" },
    { pattern: /\bthursday\b/, check: isThursday, nextFn: nextThursday, name: "Thursday" },
    { pattern: /\bfriday\b/, check: isFriday, nextFn: nextFriday, name: "Friday" },
    { pattern: /\bsaturday\b/, check: isSaturday, nextFn: nextSaturday, name: "Saturday" },
    { pattern: /\bsunday\b/, check: isSunday, nextFn: nextSunday, name: "Sunday" },
  ];

  for (const { pattern, check, nextFn, name } of weekdays) {
    if (pattern.test(lower)) {
      const d = nextOccurrence(now, check, nextFn);
      return { date: toYMD(d), phrase: name };
    }
  }

  // next week → no date resolution (too vague)
  if (/\bnext week\b/.test(lower)) {
    return { date: undefined, phrase: "next week" };
  }

  return { date: undefined, phrase: undefined };
}

/**
 * Extracts an explicit absolute time from text (e.g. "8 PM", "8:30pm", "20:00").
 * Returns HH:mm (24-hour) or undefined.
 */
export function extractTime(text: string): string | undefined {
  // 12-hour: 8 PM, 8:30 PM, 8:30pm, 8pm
  const twelve = text.match(
    /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i
  );
  if (twelve) {
    let h = parseInt(twelve[1], 10);
    const m = parseInt(twelve[2] ?? "0", 10);
    const period = twelve[3].toLowerCase();
    if (period === "pm" && h < 12) h += 12;
    if (period === "am" && h === 12) h = 0;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  // 24-hour: 20:00, 09:30
  const twentyFour = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (twentyFour) {
    return `${String(parseInt(twentyFour[1], 10)).padStart(2, "0")}:${twentyFour[2]}`;
  }

  return undefined;
}

/**
 * Extracts explicit duration from text (e.g. "for 1 hour", "for 30 mins", "for 2 hours").
 * Returns minutes or undefined.
 */
export function extractDuration(text: string): number | undefined {
  const lower = text.toLowerCase();

  // "for N hour(s)"
  const hours = lower.match(/\bfor\s+(\d+(?:\.\d+)?)\s*hours?\b/);
  if (hours) return Math.round(parseFloat(hours[1]) * 60);

  // "for N min(s) / minute(s)"
  const mins = lower.match(/\bfor\s+(\d+)\s*(?:mins?|minutes?)\b/);
  if (mins) return parseInt(mins[1], 10);

  return undefined;
}
