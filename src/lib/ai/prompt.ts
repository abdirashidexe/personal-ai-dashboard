/**
 * Builds the system prompt and user message for the Ollama organiser.
 *
 * The system prompt states hard rules the model must follow.
 * The user message provides:
 *   - the current date/weekday/timezone (so the model can resolve relative dates)
 *   - ALL input lines as read-only context (so it can resolve "after X" references)
 *   - the specific indices it must output items for
 */

import type { Chunk } from "@/lib/organise/split";

// ---- Types ----

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

// ---- Helpers ----

function localISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function localWeekday(d: Date): string {
  return new Intl.DateTimeFormat("en", { weekday: "long" }).format(d);
}

function localTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

// ---- System prompt ----

export const SYSTEM_PROMPT = `\
You are a personal organiser that classifies raw text lines into structured items.

RULES — follow exactly, no exceptions:

1. NEVER invent dates, times, or durations. Only output \`d\`, \`st\`, \`tm\`, or \`du\` when the \
input line explicitly contains a date word, time, or duration.

2. Keep the original wording of the line as \`ti\` (title). Do not rephrase, summarise, or improve it.

3. Preserve locations and uncertainty. If the date or time is vague or unclear, set \`u: true\`. \
Never guess a date.

4. "after X" → put X into \`dp\` (dependency text). Keep X verbatim.

5. "only if Y" or "if Y" at the end of the line → put Y into \`cd\` (condition text). Keep Y verbatim.

6. Recurring phrases ("daily", "every day", "each morning") → \`t: "routine"\`, \`r: "daily"\`.

7. "Buy X" or "Get X from the shop/store" → \`t: "list_item"\`, \`ln: "Shopping"\`.

8. Use compact keys. Omit fields you have no value for — never output nulls or empty strings.

9. Output exactly one item per requested index. No extra items. No explanations.`;

// ---- User message builder ----

/**
 * Builds the two-message array for a single batch call.
 *
 * @param allChunks  Every chunk from the original input (read-only context).
 * @param batchChunks  The subset the model must output items for.
 * @param now  Current local time (for date resolution context).
 */
export function buildMessages(
  allChunks: Chunk[],
  batchChunks: Chunk[],
  now: Date
): ChatMessage[] {
  const isoDate = localISODate(now);
  const weekday = localWeekday(now);
  const timezone = localTimezone();
  const batchIndices = batchChunks.map((c) => c.index).join(", ");

  const contextLines = allChunks
    .map((c) => `[${c.index}] ${c.source}`)
    .join("\n");

  const userContent = `\
Now: ${isoDate}, ${weekday}, ${timezone}

All lines (read-only context — do not output items for lines outside the requested indices):
${contextLines}

Output items only for indices: ${batchIndices}`;

  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: userContent },
  ];
}
