/**
 * Post-validation deterministic guards for AI-produced drafts.
 *
 * applyGuards() runs AFTER Zod validation and buildDraftFromItem.
 * Rules fire in priority order on strong textual signals and override
 * the AI's classification.  Guards never introduce invented data —
 * they only use what is literally in the source text plus `now` for
 * the "today" suggestion.
 *
 * Returns the same DraftItem (possibly modified) or a NeedsReview when
 * the guard concludes the item cannot be reliably classified.
 */

import type { DraftItem, NeedsReview } from "@/lib/schemas";
import { extractTime, resolveRelativeDate, extractDuration, toYMD } from "@/lib/organise/dates";
import { detectCategory } from "@/lib/organise/rules";

// ---- Routine signal patterns ----

/**
 * Strong recurrence signals. Any match forces type → "routine".
 * Order matters: longer / more specific patterns first.
 */
const ROUTINE_PATTERNS: RegExp[] = [
  /\bdaily\b/,
  /\bevery\s+day\b/,
  /\beach\s+(?:morning|evening|night|afternoon|day)\b/,
  /\bevery\s+(?:morning|evening|night|afternoon)\b/,
  /\bevery\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/,
  /\bevery\s+week\b/,
];

function hasRoutineSignal(lower: string): boolean {
  return ROUTINE_PATTERNS.some((re) => re.test(lower));
}

// ---- List-item signal patterns ----

/**
 * Shopping / list-item signals.  "Buy X" and "Get/Pick X from [place]"
 * force type → "list_item".
 */
const LIST_ITEM_PATTERNS: RegExp[] = [
  /^\s*buy\s+/i,
  /^\s*get\s+.{1,80}\b(?:from|at)\s+the\s+(?:shop|store|market|supermarket|grocers?|bakery)\b/i,
  /^\s*pick\s+up\s+.{1,80}\b(?:from|at)\s+the\s+(?:shop|store|market|supermarket|grocers?|bakery)\b/i,
];

function hasListItemSignal(source: string): boolean {
  return LIST_ITEM_PATTERNS.some((re) => re.test(source));
}

// ---- Guard implementation ----

/**
 * Applies deterministic guards to an AI-produced draft.
 *
 * Guards, in priority order:
 *  1. No alphanumeric content → review  ("?", "!!", empty)
 *  2. Routine signal → force routine + recurrence + time; remove date fields
 *  3. List-item signal → force list_item + Shopping
 *  4. Clock time + date word → force event with resolved date + startTime
 *  5. Clock time, no date word → review with event-today suggestion
 *  6. Event, no clock time in text → demote to task (preserve date as dueDate)
 *  7. Fill missing duration, dueDate, condition, dependency from source text
 *  8. Fill missing category (keyword match → "other" as last resort)
 */
export function applyGuards(
  draft: DraftItem,
  source: string,
  now: Date
): DraftItem | NeedsReview {
  const lower = source.toLowerCase();

  // ── Guard 1: no alphanumeric content → review ─────────────────────────────
  if (!/[a-zA-Z0-9]/.test(source)) {
    return { sourceText: source, reason: "Too short to process" };
  }

  // ── Guard 2: routine signal → force type + recurrence ────────────────────
  if (hasRoutineSignal(lower)) {
    const time = extractTime(source);
    const duration = extractDuration(source);
    return {
      ...draft,
      type: "routine",
      recurrence: "daily",
      // Keep existing values if guard found nothing, else update
      time: time ?? draft.time,
      durationMin: duration ?? draft.durationMin,
      // Remove one-time date / event fields
      date: undefined,
      dueDate: undefined,
      startTime: undefined,
    };
  }

  // ── Guard 3: list-item signal → force list_item ───────────────────────────
  if (hasListItemSignal(source)) {
    return {
      ...draft,
      type: "list_item",
      listName: draft.listName ?? "Shopping",
      category: "shopping",
      date: undefined,
      dueDate: undefined,
      startTime: undefined,
    };
  }

  // ── Guards 4 & 5: clock-time handling ────────────────────────────────────
  const extractedTime = extractTime(source);
  const { date: resolvedDate } = resolveRelativeDate(source, now);

  if (extractedTime && resolvedDate) {
    // Guard 4: time + date word → event
    return {
      ...draft,
      type: "event",
      date: resolvedDate,
      startTime: extractedTime,
      dueDate: undefined,
      time: undefined,
    };
  }

  if (extractedTime && !resolvedDate) {
    // Guard 5: time but no date → review with "event today" suggestion
    return {
      sourceText: source,
      reason:
        "Has a time but no date context (add today, tonight, or a weekday)",
      suggestion: {
        type: "event" as const,
        date: toYMD(now),
        startTime: extractedTime,
        uncertain: true as const,
      },
    };
  }

  // ── Guard 6: event without a clock time → demote to task ─────────────────
  // Events require a stated clock time.  If the AI called something an event
  // but the source has no time, convert it to a task and preserve any date.
  if (draft.type === "event" && !extractedTime) {
    return {
      ...draft,
      type: "task",
      dueDate: resolvedDate ?? draft.dueDate ?? draft.date,
      date: undefined,
      startTime: undefined,
    };
  }

  // ── Guards 7 & 8: fill missing optional fields ────────────────────────────
  let updated: DraftItem = { ...draft };

  // Duration — only add if the AI missed it and the source contains one
  const detectedDuration = extractDuration(source);
  if (detectedDuration && !updated.durationMin) {
    updated = { ...updated, durationMin: detectedDuration };
  }

  // dueDate for tasks — only if no dueDate yet but a date word exists
  if (updated.type === "task" && resolvedDate && !updated.dueDate) {
    updated = { ...updated, dueDate: resolvedDate };
  }

  // Condition — fill if the AI missed it
  if (!updated.condition) {
    const condMatch =
      source.match(/^(.*?)\s+only\s+if\s+(.+)$/i) ||
      source.match(/^(.*?)\s+if\s+(.+)$/i);
    if (condMatch) {
      updated = {
        ...updated,
        condition: { text: condMatch[2].trim(), status: "unresolved" },
      };
    }
  }

  // Dependency — fill if the AI missed it
  if (!updated.dependency) {
    const afterMatch = source.match(/^(.*?)\s+after\s+(.+)$/i);
    if (afterMatch) {
      updated = {
        ...updated,
        dependency: { text: afterMatch[2].trim() },
      };
    }
  }

  // Category — keyword match first, then "other"
  if (!updated.category) {
    updated = {
      ...updated,
      category: detectCategory(source) ?? "other",
    };
  }

  return updated;
}
