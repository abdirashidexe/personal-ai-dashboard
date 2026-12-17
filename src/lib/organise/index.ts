import { nanoid } from "nanoid";
import { splitInput } from "./split";
import { organiseChunk } from "./rules";
import type { DraftItem, NeedsReview, OrganiseResult } from "@/lib/schemas";

/**
 * Main organise function.
 * Splits raw text, applies rules to each chunk, and returns structured result.
 * Enforces: drafts.length + needsReview.length === chunks.length.
 * Throws if the invariant is broken (should never happen, but guards against bugs).
 *
 * @param existingCaptureId - Optional capture ID to use instead of generating a new one.
 *   Pass when re-sorting an existing capture so items link to the right row.
 */
export function organise(text: string, now: Date = new Date(), existingCaptureId?: string): OrganiseResult {
  const captureId = existingCaptureId ?? nanoid();
  const chunks = splitInput(text);

  if (chunks.length === 0) {
    return {
      drafts: [],
      needsReview: [],
      linesIn: 0,
      itemsOut: 0,
      captureId,
    };
  }

  const drafts: DraftItem[] = [];
  const needsReview: NeedsReview[] = [];

  for (const chunk of chunks) {
    const result = organiseChunk(chunk, now, captureId);
    if (result.kind === "draft") {
      drafts.push(result.item);
    } else {
      needsReview.push(result.entry);
    }
  }

  const total = drafts.length + needsReview.length;
  if (total !== chunks.length) {
    throw new Error(
      `Organiser invariant broken: ${chunks.length} chunks in, ${total} items out`
    );
  }

  return {
    drafts,
    needsReview,
    linesIn: chunks.length,
    itemsOut: total,
    captureId,
  };
}
