import { nanoid } from "nanoid";
import type { DraftItem, NeedsReview, Category } from "@/lib/schemas";
import { resolveRelativeDate, extractTime, extractDuration, toYMD } from "./dates";
import type { Chunk } from "./split";

type RuleResult = { kind: "draft"; item: DraftItem } | { kind: "review"; entry: NeedsReview };

// ---- Category keyword map ----
const CATEGORY_KEYWORDS: Array<{ keywords: string[]; category: Category }> = [
  { keywords: ["gym", "exercise", "workout", "run", "yoga", "sport"], category: "personal" },
  // dhikr / salah / salat are common Islamic devotional terms not covered by the original list
  { keywords: ["pray", "prayer", "mosque", "church", "worship", "quran", "dua", "dhikr", "salah", "salat"], category: "religious" },
  // invest / portfolio added for finance detection
  { keywords: ["rent", "bill", "invoice", "tax", "bank", "pay", "salary", "budget", "finance", "loan", "invest", "portfolio"], category: "finance" },
  { keywords: ["essay", "exam", "class", "lecture", "study", "homework", "assignment", "course", "school", "university", "college"], category: "study" },
  { keywords: ["buy", "shop", "grocery", "groceries", "supermarket", "milk", "bread", "eggs"], category: "shopping" },
  { keywords: ["errand", "post office", "dry clean", "pick up", "drop off", "pharmacy"], category: "errands" },
  { keywords: ["work", "meeting", "client", "project", "deadline", "report", "email", "colleague", "boss", "office"], category: "work" },
  { keywords: ["home", "house", "clean", "wash", "dishes", "laundry", "vacuum", "cook", "garden"], category: "home" },
];

/** Returns the best-matching category for `text`, or undefined when no keyword fires. */
export function detectCategory(text: string): Category | undefined {
  const lower = text.toLowerCase();
  for (const { keywords, category } of CATEGORY_KEYWORDS) {
    if (keywords.some((kw) => lower.includes(kw))) return category;
  }
  return undefined;
}

function makeDraft(
  source: string,
  partial: Partial<DraftItem>,
  captureId?: string
): DraftItem {
  return {
    id: nanoid(),
    type: "task",
    title: source.trim(),
    sourceText: source,
    captureId,
    category: detectCategory(source),
    ...partial,
  };
}

/**
 * Applies rules to a single chunk and returns a draft item or a needs-review entry.
 * Rules are applied in priority order and are mutually exclusive at the type level.
 * Never invents dates, times, durations, or dependencies.
 */
export function organiseChunk(
  chunk: Chunk,
  now: Date,
  captureId?: string
): RuleResult {
  const { source } = chunk;
  const lower = source.toLowerCase();

  // Garbled / too short → needs review
  if (source.replace(/\s/g, "").length < 2) {
    return {
      kind: "review",
      entry: { sourceText: source, reason: "Too short to process" },
    };
  }

  // ---- Rule 3: Routine ("daily", "every day", "each morning") ----
  if (
    /\bdaily\b/.test(lower) ||
    /\bevery\s+day\b/.test(lower) ||
    /\beach\s+morning\b/.test(lower)
  ) {
    const time = extractTime(source);
    const duration = extractDuration(source);
    return {
      kind: "draft",
      item: makeDraft(source, {
        type: "routine",
        recurrence: "daily",
        time,
        durationMin: duration,
        category: detectCategory(source),
      }, captureId),
    };
  }

  // ---- Rule 4: Buy X / get X from the shop → list_item ----
  if (
    /^\s*buy\s+/i.test(source) ||
    /^\s*get\s+.{1,60}(?:from\s+the\s+shop|from\s+the\s+store|at\s+the\s+shop|at\s+the\s+store)\b/i.test(source)
  ) {
    return {
      kind: "draft",
      item: makeDraft(source, {
        type: "list_item",
        listName: "Shopping",
        category: "shopping",
      }, captureId),
    };
  }

  // ---- Rule 1: Conditional ("only if ...", "if ...") ----
  const condMatch =
    source.match(/^(.*?)\s+only\s+if\s+(.+)$/i) ||
    source.match(/^(.*?)\s+if\s+(.+)$/i);
  if (condMatch) {
    const baseTitle = condMatch[1].trim() || source;
    const condText = condMatch[2].trim();
    return {
      kind: "draft",
      item: makeDraft(source, {
        title: baseTitle,
        type: "task",
        condition: { text: condText, status: "unresolved" },
        category: detectCategory(source),
      }, captureId),
    };
  }

  // ---- Rule 2: Dependency ("after X") ----
  const afterMatch = source.match(/^(.*?)\s+after\s+(.+)$/i);
  if (afterMatch) {
    const baseTitle = afterMatch[1].trim() || source;
    const depText = afterMatch[2].trim();
    return {
      kind: "draft",
      item: makeDraft(source, {
        title: baseTitle,
        type: "task",
        dependency: { text: depText },
        category: detectCategory(source),
      }, captureId),
    };
  }

  // ---- Relative date & time detection ----
  const { date: resolvedDate, phrase: datePhrase } = resolveRelativeDate(source, now);
  const extractedTime = extractTime(source);
  const extractedDuration = extractDuration(source);

  // ---- Rule 5: Explicit time + resolved date → event ----
  if (extractedTime && resolvedDate) {
    return {
      kind: "draft",
      item: makeDraft(source, {
        type: "event",
        date: resolvedDate,
        startTime: extractedTime,
        endTime: null,
        durationMin: extractedDuration,
        datePhrase,
        category: detectCategory(source),
      }, captureId),
    };
  }

  // Explicit time without a resolved date → needs review (time present but no date context)
  // Pre-fill a suggestion: "event today at <time>, uncertain" so confirming is one tap.
  if (extractedTime && !resolvedDate) {
    return {
      kind: "review",
      entry: {
        sourceText: source,
        reason: "Has a time but no date context (add today, tonight, or a weekday)",
        suggestion: {
          type: "event" as const,
          date: toYMD(now),
          startTime: extractedTime,
          uncertain: true as const,
        },
      },
    };
  }

  // ---- Rule 6: Duration without other triggers → task with duration ----
  if (extractedDuration) {
    return {
      kind: "draft",
      item: makeDraft(source, {
        type: "task",
        dueDate: resolvedDate,
        durationMin: extractedDuration,
        datePhrase,
        category: detectCategory(source),
      }, captureId),
    };
  }

  // ---- Rule 7 / 8: Dated task or plain task ----
  return {
    kind: "draft",
    item: makeDraft(source, {
      type: "task",
      dueDate: resolvedDate,
      datePhrase,
      category: detectCategory(source),
    }, captureId),
  };
}
