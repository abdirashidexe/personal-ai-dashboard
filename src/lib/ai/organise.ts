/**
 * Transport-agnostic AI organiser.
 *
 * organiseBatches() is an async generator that:
 *  - splits chunks into batches of ~5
 *  - calls the provided chat() function for each batch
 *  - validates each item with Zod (invalid items become NeedsReview, never dropped)
 *  - guards against invented dates/times/durations
 *  - retries once on unusable responses, then falls back to rules-based organisation
 *  - falls back immediately on network errors (TypeError) for all remaining batches
 *  - enforces the lines-in === items-out invariant per batch and in total
 *
 * The chat() function is the only I/O dependency, so behaviour is identical
 * whether called from the browser or from the eval script.
 */

import { nanoid } from "nanoid";
import type { Chunk } from "@/lib/organise/split";
import { organiseChunk } from "@/lib/organise/rules";
import type { DraftItem, NeedsReview } from "@/lib/schemas";
import { ModelItemSchema, modelOutputJsonSchema } from "./schema";
import type { ModelItem } from "./schema";
import { buildMessages } from "./prompt";
import type { ChatMessage } from "./prompt";

// ---- Public types ----

export interface ChatRequest {
  messages: ChatMessage[];
  format: Record<string, unknown>;
  signal?: AbortSignal;
}

/** Transport-agnostic chat function. Returns the assistant message content. */
export type ChatFn = (req: ChatRequest) => Promise<string>;

/** Result of processing one batch of chunks. */
export interface BatchResult {
  /** Zero-based batch index (first batch = 0). */
  batchIndex: number;
  /** Whether this batch was processed by AI or the rules-based fallback. */
  origin: "ai" | "basic";
  drafts: DraftItem[];
  needsReview: NeedsReview[];
  /** Always equals batchChunks.length. */
  linesIn: number;
  /** Always equals drafts.length + needsReview.length (=== linesIn). */
  itemsOut: number;
  /** True when a network TypeError was the reason for falling back. */
  transportError?: true;
}

export interface OrganiseBatchesOptions {
  chunks: Chunk[];
  now: Date;
  captureId: string;
  /** Transport function. Receives messages and format, returns model content. */
  chat: ChatFn;
  /** Optional outer abort signal (user cancel). */
  signal?: AbortSignal;
  /** Number of chunks per batch. Defaults to 5. */
  batchSize?: number;
  /** Per-batch timeout in ms. Defaults to 180 000 (3 min). */
  timeoutMs?: number;
}

// ---- Temporal-token guard ----

/**
 * Returns true when `text` contains at least one token that could justify
 * the model outputting a date, time, or duration.
 *
 * Without a supporting token, fields `d`, `st`, `tm`, and `du` are discarded
 * to prevent the model from inventing temporal information.
 */
function hasTemporalToken(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\d/.test(text) ||
    /\b(today|tonight|tomorrow|yesterday)\b/.test(lower) ||
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\b/.test(
      lower
    ) ||
    /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b/.test(
      lower
    ) ||
    /\b(noon|midnight)\b/.test(lower)
  );
}

// ---- DraftItem builder ----

function buildDraftFromItem(
  item: ModelItem,
  chunk: Chunk,
  captureId: string
): DraftItem {
  const src = chunk.source;
  const temporal = hasTemporalToken(src);

  const draft: DraftItem = {
    id: nanoid(),
    type: item.t,
    title: item.ti.trim() || src.trim(),
    sourceText: src,
    captureId,
    origin: "ai",
    uncertain: item.u,
  };

  if (item.c) draft.category = item.c;

  // Apply temporal fields only when the source actually contains a temporal token.
  if (temporal) {
    if (item.d) {
      if (item.t === "event") {
        draft.date = item.d;
      } else if (item.t !== "routine") {
        draft.dueDate = item.d;
      }
    }
    if (item.st && item.t === "event") draft.startTime = item.st;
    if (item.tm && item.t === "routine") draft.time = item.tm;
    if (item.du) draft.durationMin = item.du;
  }

  // Non-temporal fields are always applied.
  if (item.cd) draft.condition = { text: item.cd, status: "unresolved" };
  if (item.dp) draft.dependency = { text: item.dp };
  if (item.r === "daily") draft.recurrence = "daily";
  if (item.ln) draft.listName = item.ln;

  return draft;
}

// ---- Rules-based fallback for a batch ----

function basicBatch(
  batchChunks: Chunk[],
  captureId: string,
  now: Date
): { drafts: DraftItem[]; needsReview: NeedsReview[] } {
  const drafts: DraftItem[] = [];
  const needsReview: NeedsReview[] = [];
  for (const chunk of batchChunks) {
    const result = organiseChunk(chunk, now, captureId);
    if (result.kind === "draft") {
      drafts.push({ ...result.item, origin: "basic" });
    } else {
      needsReview.push(result.entry);
    }
  }
  return { drafts, needsReview };
}

// ---- Invariant check ----

function checkBatchInvariant(result: BatchResult, batchChunks: Chunk[]): void {
  const expected = batchChunks.length;
  const actual = result.drafts.length + result.needsReview.length;
  if (actual !== expected) {
    throw new Error(
      `AI organiser invariant broken for batch ${result.batchIndex}: ` +
        `${expected} chunks in, ${actual} items out`
    );
  }
  if (result.linesIn !== expected || result.itemsOut !== actual) {
    throw new Error(
      `AI organiser invariant broken for batch ${result.batchIndex}: ` +
        `linesIn/itemsOut metadata inconsistent`
    );
  }
}

// ---- Response parser ----

/**
 * Parses raw model output and maps it to drafts/needsReview for `batchChunks`.
 *
 * Returns null ("unusable") when:
 *  - JSON is not parseable
 *  - there is no `items` array
 *  - no item passes per-item Zod validation
 *
 * Otherwise returns the mapping (some chunks may become NeedsReview if their
 * index is missing, invalid, or duplicated in the response).
 */
function parseAndMapBatch(
  content: string,
  batchChunks: Chunk[],
  captureId: string
): { drafts: DraftItem[]; needsReview: NeedsReview[] } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return null;
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray((parsed as Record<string, unknown>).items)
  ) {
    return null;
  }

  const rawItems = (parsed as { items: unknown[] }).items;
  const validIndices = new Set(batchChunks.map((c) => c.index));
  const indexMap = new Map<number, ModelItem>();

  for (const rawItem of rawItems) {
    const result = ModelItemSchema.safeParse(rawItem);
    if (result.success) {
      const item = result.data;
      // Only accept indices in this batch; first valid item wins (duplicates dropped).
      if (validIndices.has(item.i) && !indexMap.has(item.i)) {
        indexMap.set(item.i, item);
      }
    }
  }

  if (indexMap.size === 0) return null; // no valid items → unusable

  const drafts: DraftItem[] = [];
  const needsReview: NeedsReview[] = [];

  for (const chunk of batchChunks) {
    const aiItem = indexMap.get(chunk.index);
    if (aiItem) {
      drafts.push(buildDraftFromItem(aiItem, chunk, captureId));
    } else {
      needsReview.push({
        sourceText: chunk.source,
        reason: "AI output couldn't be read — check this one",
      });
    }
  }

  return { drafts, needsReview };
}

// ---- Signal combiner ----

function anySignal(signals: AbortSignal[]): AbortSignal {
  if (signals.length === 0) return new AbortController().signal;
  if (signals.length === 1) return signals[0];
  const ctrl = new AbortController();
  for (const sig of signals) {
    if (sig.aborted) {
      ctrl.abort(sig.reason);
      return ctrl.signal;
    }
    sig.addEventListener("abort", () => ctrl.abort(sig.reason), { once: true });
  }
  return ctrl.signal;
}

// ---- Main generator ----

/**
 * Processes `chunks` in sequential batches, yielding one BatchResult per batch.
 *
 * The generator never throws: all errors either trigger a retry, a per-batch fallback,
 * or a transport-dead path that flushes the remaining batches to basic.
 *
 * The lines-in === items-out invariant is enforced at every yield point.
 */
export async function* organiseBatches(
  opts: OrganiseBatchesOptions
): AsyncGenerator<BatchResult> {
  const {
    chunks,
    now,
    captureId,
    chat,
    signal,
    batchSize = 5,
    timeoutMs = 180_000,
  } = opts;

  if (chunks.length === 0) return;

  let transportDead = false;
  let batchIndex = 0;

  for (let start = 0; start < chunks.length; start += batchSize) {
    const batchChunks = chunks.slice(start, start + batchSize);

    // ---- Fast path: user cancelled or transport is dead ----
    if (signal?.aborted || transportDead) {
      const { drafts, needsReview } = basicBatch(batchChunks, captureId, now);
      const result: BatchResult = {
        batchIndex,
        origin: "basic",
        drafts,
        needsReview,
        linesIn: batchChunks.length,
        itemsOut: drafts.length + needsReview.length,
        ...(transportDead ? { transportError: true as const } : {}),
      };
      checkBatchInvariant(result, batchChunks);
      yield result;
      batchIndex++;
      continue;
    }

    // ---- Try AI (up to 2 attempts) ----
    let aiResult: ReturnType<typeof parseAndMapBatch> = null;
    let wasTransportError = false;

    for (let attempt = 0; attempt < 2; attempt++) {
      // Check outer cancellation before each attempt.
      if (signal?.aborted) break;

      const batchAbort = new AbortController();
      const timerId = setTimeout(
        () => batchAbort.abort("timeout"),
        timeoutMs
      );

      const signalParts: AbortSignal[] = [batchAbort.signal];
      if (signal) signalParts.push(signal);
      const combinedSignal = anySignal(signalParts);

      try {
        const messages = buildMessages(allChunks(chunks), batchChunks, now);
        const content = await chat({
          messages,
          format: modelOutputJsonSchema,
          signal: combinedSignal,
        });
        clearTimeout(timerId);

        const parsed = parseAndMapBatch(content, batchChunks, captureId);
        if (parsed !== null) {
          aiResult = parsed;
          break; // usable response
        }
        // Unusable (bad JSON / no valid items) — retry on next iteration.
      } catch (err) {
        clearTimeout(timerId);

        if (err instanceof TypeError) {
          // Network error (Ollama not running, CORS blocked, etc.)
          // Mark transport dead so all remaining batches go to basic.
          transportDead = true;
          wasTransportError = true;
          break;
        }

        // If the outer signal fired, do not retry.
        if (signal?.aborted) break;

        // Timeout (batchAbort fired) or other non-network error — retry.
      }
    }

    // ---- Emit result ----
    if (aiResult !== null && !wasTransportError) {
      const result: BatchResult = {
        batchIndex,
        origin: "ai",
        drafts: aiResult.drafts,
        needsReview: aiResult.needsReview,
        linesIn: batchChunks.length,
        itemsOut: aiResult.drafts.length + aiResult.needsReview.length,
      };
      checkBatchInvariant(result, batchChunks);
      yield result;
    } else {
      const { drafts, needsReview } = basicBatch(batchChunks, captureId, now);
      const result: BatchResult = {
        batchIndex,
        origin: "basic",
        drafts,
        needsReview,
        linesIn: batchChunks.length,
        itemsOut: drafts.length + needsReview.length,
        ...(wasTransportError ? { transportError: true as const } : {}),
      };
      checkBatchInvariant(result, batchChunks);
      yield result;
    }

    batchIndex++;
  }
}

/**
 * Passes all chunks as context. Extracted so the call site reads clearly.
 */
function allChunks(chunks: Chunk[]): Chunk[] {
  return chunks;
}
