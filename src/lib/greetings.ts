/**
 * Rotating greeting header
 *
 * Picks a phrase based on the current time of day, optionally inserting the
 * user's name. The chosen phrase is persisted to sessionStorage (per browser
 * tab) so it stays stable while the user navigates around the app. A new
 * phrase is picked when the time-of-day bucket changes (e.g. afternoon →
 * evening). The last-shown phrase is remembered in localStorage so the same
 * phrase is never repeated back-to-back.
 */

import { useEffect, useState } from "react";

// ---------------------------------------------------------------------------
// 1. Phrase pools
// ---------------------------------------------------------------------------

/** Six named time windows */
export type TimeBucket =
  | "lateNight"    // 00:00–04:59
  | "earlyMorning" // 05:00–08:59
  | "morning"      // 09:00–11:59
  | "afternoon"    // 12:00–16:59
  | "evening"      // 17:00–21:59
  | "night";       // 22:00–23:59

const TIME_POOL: Record<TimeBucket, string[]> = {
  lateNight: [
    "Late night sessions, {name}?",
    "Burning the midnight oil, {name}?",
    "Still up, {name}?",
    "The quiet hours, {name}",
  ],
  earlyMorning: [
    "Early start, {name}",
    "Rise and shine, {name}",
    "Coffee first, {name}?",
  ],
  morning: [
    "Good morning, {name}",
    "Fresh slate, {name}",
    "Let's get going, {name}",
  ],
  afternoon: [
    "Good afternoon, {name}",
    "Afternoon, {name}",
    "Keeping the momentum, {name}?",
    "Halfway there, {name}",
  ],
  evening: [
    "Good evening, {name}",
    "Winding down, {name}?",
    "Evening, {name}",
  ],
  night: [
    "Night owl mode, {name}",
    "One last thing, {name}?",
  ],
};

/** Phrases that fit any time of day */
const ANY_TIME_POOL: string[] = [
  "After you, {name}",
  "All systems are working, {name}",
  "What's on your mind, {name}?",
  "Back at it, {name}",
  "Welcome back, {name}",
  "Ready when you are, {name}",
  "Let's make a plan, {name}",
  "Good to see you, {name}",
  "Where were we, {name}?",
  "Your move, {name}",
  "Let's get it done, {name}",
  "Hey there, {name}",
];

/** Phrases that only appear on specific days of the week (0 = Sunday … 6 = Saturday) */
const DAY_POOL: Array<{ days: number[]; phrase: string }> = [
  { days: [1],    phrase: "Happy Monday, {name}" },
  { days: [5],    phrase: "It's Jumm'ah, {name}!" },
  { days: [0, 6], phrase: "Weekend mode, {name}" },
];

// ---------------------------------------------------------------------------
// 2. Time bucket helper
// ---------------------------------------------------------------------------

export function getTimeBucket(date: Date): TimeBucket {
  const h = date.getHours();
  if (h < 5)  return "lateNight";
  if (h < 9)  return "earlyMorning";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  if (h < 22) return "evening";
  return "night";
}

/** A stable storage key for the current time window + date */
function bucketKey(date: Date): string {
  const bucket = getTimeBucket(date);
  const yyyy = date.getFullYear();
  const mm   = String(date.getMonth() + 1).padStart(2, "0");
  const dd   = String(date.getDate()).padStart(2, "0");
  return `greeting:${bucket}:${yyyy}-${mm}-${dd}`;
}

// ---------------------------------------------------------------------------
// 3. Phrase formatting
// ---------------------------------------------------------------------------

/**
 * Inserts the name into a template like `"Good morning, {name}"`.
 * When name is blank the `, {name}` placeholder (and variations) is removed
 * cleanly, keeping any trailing punctuation.
 *
 * Examples (name = ""):
 *   "Late night sessions, {name}?" → "Late night sessions?"
 *   "After you, {name}"           → "After you"
 *   "It's Jumm'ah, {name}!"       → "It's Jumm'ah!"
 *   "Good morning, {name}"        → "Good morning"
 */
export function formatGreeting(template: string, name: string): string {
  if (name.trim()) {
    return template.replace("{name}", name.trim());
  }
  // Remove ", {name}" keeping any trailing punctuation
  return template.replace(/,\s*\{name\}/, "");
}

// ---------------------------------------------------------------------------
// 4. Random pick with no-repeat
// ---------------------------------------------------------------------------

const LAST_SHOWN_KEY = "greeting:lastShown";

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Picks a greeting template for the given date.
 * - 65 % chance: draw from the time-of-day pool
 * - 35 % chance: draw from the any-time + day-specific pool
 * The last-shown template is excluded from both pools to prevent repeats.
 * If a pool is exhausted after exclusion, the other pool is tried.
 */
export function pickGreeting(date: Date): string {
  const bucket = getTimeBucket(date);
  const dow    = date.getDay();

  const timePool = [...TIME_POOL[bucket]];

  const dayPhrases = DAY_POOL.filter((d) => d.days.includes(dow)).map((d) => d.phrase);
  const anyPool    = [...ANY_TIME_POOL, ...dayPhrases];

  let lastShown: string | null = null;
  try {
    lastShown = localStorage.getItem(LAST_SHOWN_KEY);
  } catch {
    // localStorage unavailable (SSR, private browsing, etc.)
  }

  // Remove last-shown from both pools
  const filteredTime = timePool.filter((p) => p !== lastShown);
  const filteredAny  = anyPool.filter((p) => p !== lastShown);

  let chosen: string;

  const preferTime = Math.random() < 0.65;

  if (preferTime) {
    const pool = filteredTime.length > 0 ? filteredTime : filteredAny;
    chosen = pickRandom(pool.length > 0 ? pool : timePool);
  } else {
    const pool = filteredAny.length > 0 ? filteredAny : filteredTime;
    chosen = pickRandom(pool.length > 0 ? pool : anyPool);
  }

  // Persist so the next pick can skip it
  try {
    localStorage.setItem(LAST_SHOWN_KEY, chosen);
  } catch {
    // ignore
  }

  return chosen;
}

// ---------------------------------------------------------------------------
// 5. Session-scoped persistence
// ---------------------------------------------------------------------------

/**
 * Returns the greeting template for the current time window in this tab.
 * Re-picks when the time-of-day bucket has changed since last check.
 */
export function getSessionGreeting(date: Date): string {
  const key = bucketKey(date);
  try {
    const stored = sessionStorage.getItem(key);
    if (stored) return stored;
  } catch {
    // sessionStorage unavailable
  }

  const chosen = pickGreeting(date);

  try {
    // Clear any stale greeting keys from previous buckets in this tab
    const keysToDelete: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith("greeting:") && k !== key) keysToDelete.push(k);
    }
    keysToDelete.forEach((k) => sessionStorage.removeItem(k));
    sessionStorage.setItem(key, chosen);
  } catch {
    // ignore
  }

  return chosen;
}

// ---------------------------------------------------------------------------
// 6. React hook
// ---------------------------------------------------------------------------

/**
 * Returns the formatted greeting string (with name inserted) once the
 * component has mounted in the browser. Returns `null` during SSR and
 * before hydration so the caller can render a non-breaking space to hold
 * the header's height.
 *
 * Re-evaluates every 60 seconds so a tab left open across a time-window
 * boundary (e.g. afternoon → evening) picks a fresh phrase.
 */
export function useGreeting(name: string): string | null {
  const [template, setTemplate] = useState<string | null>(null);

  useEffect(() => {
    function refresh() {
      const now = new Date();
      const t = getSessionGreeting(now);
      setTemplate((prev) => {
        // Only update if the bucket has changed (session key changed means
        // getSessionGreeting already picked a new one)
        if (prev === null) return t;
        const prevKey = sessionStorage.getItem("greeting:_lastKey");
        const curKey  = bucketKey(now);
        if (prevKey !== curKey) {
          try { sessionStorage.setItem("greeting:_lastKey", curKey); } catch { /* ignore */ }
          return t;
        }
        return prev;
      });
      try { sessionStorage.setItem("greeting:_lastKey", bucketKey(now)); } catch { /* ignore */ }
    }

    refresh();
    const id = setInterval(refresh, 60_000);
    return () => clearInterval(id);
  }, []);

  if (template === null) return null;
  return formatGreeting(template, name);
}
