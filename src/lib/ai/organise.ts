/**
 * Transport-agnostic AI organiser.
 *
 * organiseBatches() is an async generator that:
 *  - splits chunks into batches of ~5
 *  - calls the provided chat() function for each batch
 *  - validates each item with Zod (invalid items become NeedsReview, never dropped)
 *  - guards against invented dates/times/durations
 *  - applies deterministic post-validation guards (applyGuards)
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
import { applyGuards } from "./guards";

// ── Public types ─────────────────────────────────────────────────────────────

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

// ── Trace types ───────────────────────────────────────────────────────────────

/**
 * Emitted once per batch attempt after the model responds.
 * Always emitted even if the response is unusable.
 */
export interface TraceAttemptEvent {
  kind: "attempt";
  batchIndex: number;
  /** 0-based attempt number within this batch. */
  attempt: number;
  /** Raw string the model returned. */
  rawContent: string;
  /** All items in the model's `items` array before filtering (pre-Zod). */
  allRawItems: unknown[];
  /** Items that failed Zod validation. */
  zodFailures: Array<{ rawItem: unknown; error: string }>;
  /**
   * Items that passed Zod but had an `i` index outside this batch.
   * Non-empty here strongly suggests the model is using local (0,1,2…)
   * instead of global batch indices.
   */
  outOfBatchItems: Array<{ rawItem: unknown; modelIndex: number }>;
  /** true when at least one valid in-batch item was found. */
  usable: boolean;
}

/**
 * Emitted once per chunk in a successfully-parsed batch.
 */
export interface TraceChunkEvent {
  kind: "chunk";
  batchIndex: number;
  /** Global index of this chunk. */
  chunkIndex: number;
  source: string;
  outcome: "ok" | "missing-index" | "guard-to-review";
  /** The raw JSON object the model produced for this index (if any). */
  rawItem?: unknown;
  /** Fields discarded by the temporal guard inside buildDraftFromItem. */
  droppedFields?: string[];
  /** Draft produced by buildDraftFromItem before applyGuards runs. */
  preguardDraft?: DraftItem;
  /** Final draft after guards (if outcome is "ok"). */
  finalDraft?: DraftItem;
  /** Review entry produced by guards (if outcome is "guard-to-review"). */
  guardReview?: NeedsReview;
}

export type TraceEvent = TraceAttemptEvent | TraceChunkEvent;

/** Callback invoked with diagnostic information during AI processing. */
export type OnTrace = (event: TraceEvent) => void;

// ── OrganiseBatches options ───────────────────────────────────────────────────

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
  /**
   * Optional diagnostic callback.  Called with one event per model attempt
   * and one event per chunk in every successfully-parsed batch.
   * Not called for fallback-basic batches.
   */
  onTrace?: OnTrace;
}

// ── Temporal-token guard ─────────────────────────────────────────────────────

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
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\b/.test(lower) ||
    /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)\b/.test(lower) ||
    /\b(noon|midnight)\b/.test(lower)
  );
}

// ── DraftItem builder ─────────────────────────────────────────────────────────

/**
 * Builds a DraftItem from a validated ModelItem and its source chunk.
 *
 * @param droppedFields  Mutable array; descriptions of temporal fields that
 *                       were discarded by the guard are pushed here.
 */
function buildDraftFromItem(
  item: ModelItem,
  chunk: Chunk,
  captureId: string,
  droppedFields: string[]
): DraftItem {
  const src = chunk.source;
  const temporal = hasTemporalToken(src);
  const noTempMsg = "(no temporal token in source)";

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
      } else {
        droppedFields.push(`d="${item.d}" (routines don't have a one-time date)`);
      }
    }
    if (item.st) {
      if (item.t === "event") {
        draft.startTime = item.st;
      } else {
        droppedFields.push(`st="${item.st}" (startTime only on events, got t="${item.t}")`);
      }
    }
    if (item.tm) {
      if (item.t === "routine") {
        draft.time = item.tm;
      } else {
        droppedFields.push(`tm="${item.tm}" (time only on routines, got t="${item.t}")`);
      }
    }
    if (item.du) draft.durationMin = item.du;
  } else {
    if (item.d)  droppedFields.push(`d="${item.d}" ${noTempMsg}`);
    if (item.st) droppedFields.push(`st="${item.st}" ${noTempMsg}`);
    if (item.tm) droppedFields.push(`tm="${item.tm}" ${noTempMsg}`);
    if (item.du) droppedFields.push(`du=${item.du} ${noTempMsg}`);
  }

  // Non-temporal fields — always applied.
  if (item.cd) draft.condition  = { text: item.cd, status: "unresolved" };
  if (item.dp) draft.dependency = { text: item.dp };
  if (item.r === "daily") draft.recurrence = "daily";
  if (item.ln) draft.listName = item.ln;

  return draft;
}

// ── Rules-based fallback for a batch ──────────────────────────────────────────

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

// ── Invariant check ───────────────────────────────────────────────────────────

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

// ── Response parser ───────────────────────────────────────────────────────────

/**
 * Parses raw model output, maps items to chunks, applies guards, and
 * emits trace events.
 *
 * Returns null ("unusable") when:
 *  - JSON is not parseable
 *  - there is no `items` array
 *  - no item passes per-item Zod validation for the current batch
 *
 * Otherwise returns the mapping (some chunks may become NeedsReview if their
 * index is missing, invalid, or duplicated in the response).
 */
function parseAndMapBatch(
  content: string,
  batchChunks: Chunk[],
  captureId: string,
  now: Date,
  batchIndex: number,
  attempt: number,
  onTrace?: OnTrace
): { drafts: DraftItem[]; needsReview: NeedsReview[] } | null {
  // ---- Parse JSON ----
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    onTrace?.({
      kind: "attempt",
      batchIndex,
      attempt,
      rawContent: content,
      allRawItems: [],
      zodFailures: [],
      outOfBatchItems: [],
      usable: false,
    });
    return null;
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Array.isArray((parsed as Record<string, unknown>).items)
  ) {
    onTrace?.({
      kind: "attempt",
      batchIndex,
      attempt,
      rawContent: content,
      allRawItems: [],
      zodFailures: [],
      outOfBatchItems: [],
      usable: false,
    });
    return null;
  }

  const rawItems = (parsed as { items: unknown[] }).items;
  const validIndices = new Set(batchChunks.map((c) => c.index));

  // ---- Classify every raw item ----
  const zodFailures: Array<{ rawItem: unknown; error: string }> = [];
  const outOfBatchItems: Array<{ rawItem: unknown; modelIndex: number }> = [];
  // Map: index → first valid item + its raw value
  const indexMap = new Map<number, { item: ModelItem; raw: unknown }>();
  // Also track Zod-invalid items per index (for trace diagnostics)
  const zodInvalidByIndex = new Map<number, { rawItem: unknown; error: string }>();

  for (const rawItem of rawItems) {
    const result = ModelItemSchema.safeParse(rawItem);
    if (!result.success) {
      const rawIdx =
        typeof rawItem === "object" && rawItem !== null
          ? (rawItem as Record<string, unknown>).i
          : undefined;
      if (typeof rawIdx === "number" && validIndices.has(rawIdx) && !zodInvalidByIndex.has(rawIdx)) {
        zodInvalidByIndex.set(rawIdx, { rawItem, error: result.error.message });
      }
      zodFailures.push({ rawItem, error: result.error.message });
      continue;
    }

    const item = result.data;
    if (!validIndices.has(item.i)) {
      outOfBatchItems.push({ rawItem, modelIndex: item.i });
      continue;
    }
    // First valid item for this index wins; duplicates dropped.
    if (!indexMap.has(item.i)) {
      indexMap.set(item.i, { item, raw: rawItem });
    }
  }

  const usable = indexMap.size > 0;

  onTrace?.({
    kind: "attempt",
    batchIndex,
    attempt,
    rawContent: content,
    allRawItems: rawItems,
    zodFailures,
    outOfBatchItems,
    usable,
  });

  if (!usable) return null;

  // ---- Build drafts / needsReview, applying guards ----
  const drafts: DraftItem[] = [];
  const needsReview: NeedsReview[] = [];

  for (const chunk of batchChunks) {
    const entry = indexMap.get(chunk.index);

    if (!entry) {
      // AI skipped or invalidated this index — fall back to rules so the item
      // gets a sensible default rather than a blank "couldn't read" card.
      const zodFail = zodInvalidByIndex.get(chunk.index);
      const ruleResult = organiseChunk(chunk, now, captureId);
      const zodReason = zodFail ? ` (model output was invalid: ${zodFail.error.slice(0, 60)})` : "";
      if (ruleResult.kind === "review") {
        // Rules also can't classify this (e.g. garbled) → keep as review
        needsReview.push({ ...ruleResult.entry, reason: ruleResult.entry.reason + zodReason });
      } else {
        // Rules produced a draft → apply guards on top
        const guarded = applyGuards({ ...ruleResult.item, origin: "ai" }, chunk.source, now);
        if ("type" in guarded) {
          drafts.push(guarded);
        } else {
          needsReview.push(guarded);
        }
      }
      onTrace?.({
        kind: "chunk",
        batchIndex,
        chunkIndex: chunk.index,
        source: chunk.source,
        outcome: "missing-index",
        rawItem: zodFail?.rawItem,
      });
      continue;
    }

    const droppedFields: string[] = [];
    const preguardDraft = buildDraftFromItem(entry.item, chunk, captureId, droppedFields);
    const guardResult = applyGuards(preguardDraft, chunk.source, now);

    if ("type" in guardResult) {
      // Guard returned a DraftItem
      drafts.push(guardResult);
      onTrace?.({
        kind: "chunk",
        batchIndex,
        chunkIndex: chunk.index,
        source: chunk.source,
        outcome: "ok",
        rawItem: entry.raw,
        droppedFields: droppedFields.length > 0 ? droppedFields : undefined,
        preguardDraft,
        finalDraft: guardResult,
      });
    } else {
      // Guard converted to NeedsReview
      needsReview.push(guardResult);
      onTrace?.({
        kind: "chunk",
        batchIndex,
        chunkIndex: chunk.index,
        source: chunk.source,
        outcome: "guard-to-review",
        rawItem: entry.raw,
        droppedFields: droppedFields.length > 0 ? droppedFields : undefined,
        preguardDraft,
        guardReview: guardResult,
      });
    }
  }

  return { drafts, needsReview };
}

// ── Signal combiner ───────────────────────────────────────────────────────────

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

// ── Main generator ────────────────────────────────────────────────────────────

/**
 * Processes `chunks` in sequential batches, yielding one BatchResult per batch.
 *
 * The generator never throws: all errors either trigger a retry, a per-batch
 * fallback, or a transport-dead path that flushes remaining batches to basic.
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
    onTrace,
    batchSize = 5,
    timeoutMs = 180_000,
  } = opts;

  if (chunks.length === 0) return;

  let transportDead = false;
  let batchIndex = 0;

  for (let start = 0; start < chunks.length; start += batchSize) {
    const batchChunks = chunks.slice(start, start + batchSize);

    // ── Fast path: cancelled or transport dead ──────────────────────────────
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

    // ── Try AI (up to 2 attempts) ───────────────────────────────────────────
    let aiResult: ReturnType<typeof parseAndMapBatch> = null;
    let wasTransportError = false;

    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal?.aborted) break;

      const batchAbort = new AbortController();
      const timerId = setTimeout(() => batchAbort.abort("timeout"), timeoutMs);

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

        const parsed = parseAndMapBatch(
          content,
          batchChunks,
          captureId,
          now,
          batchIndex,
          attempt,
          onTrace
        );
        if (parsed !== null) {
          aiResult = parsed;
          break; // usable response
        }
        // Unusable — retry on next iteration.
      } catch (err) {
        clearTimeout(timerId);

        if (err instanceof TypeError) {
          // Network error — mark transport dead.
          transportDead = true;
          wasTransportError = true;
          break;
        }

        if (signal?.aborted) break;
        // Timeout or other non-network error — retry.
      }
    }

    // ── Emit result ─────────────────────────────────────────────────────────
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
