import { format, parseISO } from "date-fns";

/** Returns today's date as YYYY-MM-DD in local time */
export function todayStr(): string {
  return format(new Date(), "yyyy-MM-dd");
}

/** Parses a YYYY-MM-DD string and returns a Date at midnight local time */
export function parseLocalDate(str: string): Date {
  // date-fns parseISO treats YYYY-MM-DD as local midnight
  return parseISO(str);
}

/** Formats HH:mm according to 12/24h preference */
export function formatTime(hhmm: string, use12h: boolean): string {
  if (!hhmm) return "";
  const [hStr, mStr] = hhmm.split(":");
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (use12h) {
    const period = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${period}`;
  }
  return hhmm;
}

/** Formats a local YYYY-MM-DD string as a human-readable date */
export function formatDate(yyyymmdd: string): string {
  try {
    return format(parseISO(yyyymmdd), "EEE, MMM d");
  } catch {
    return yyyymmdd;
  }
}

/** Returns a time-based greeting */
export function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
