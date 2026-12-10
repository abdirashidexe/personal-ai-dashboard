"use client";

/**
 * React hook that runs the AI organiser for a pending capture.
 *
 * Usage:
 *   const { status, processed, total, transportError, cancel } = useAiOrganise(captureId);
 *
 * While running, it streams BatchResults into sessionStorage under `drafts:<captureId>`,
 * updating the stored OrganiseResult after each batch so the review page renders
 * incrementally. When complete (or cancelled), `status` becomes "done".
 */

import { useEffect, useRef, useState } from "react";
import { nanoid } from "nanoid";
import type { OrganiseResult, DraftItem, NeedsReview } from "@/lib/schemas";
import { organiseBatches } from "./organise";
import { createOllamaChat } from "./ollama";
import { validateBaseUrl } from "./baseUrl";
import { getSettings } from "@/db/repositories/settings";
import type { Chunk } from "@/lib/organise/split";

// ---- Pending payload (written by CaptureBox, consumed here) ----

export interface PendingPayload {
  mode: "ai";
  chunks: Chunk[];
  /** Local ISO date string passed to the organiser (locale-safe). */
  now: string; // ISO timestamp
  captureId: string;
}

export type AiOrganiseStatus = "idle" | "running" | "done" | "error";

interface RunState {
  status: AiOrganiseStatus;
  processed: number;
  total: number;
  transportError: boolean;
}

export interface AiOrganiseState {
  status: AiOrganiseStatus;
  /** Chunks processed so far. */
  processed: number;
  /** Total chunks to process. */
  total: number;
  /** True when at least one batch fell back due to a network error. */
  transportError: boolean;
  /** Abort the run; remaining chunks go to basic. */
  cancel: () => void;
}

const IDLE_STATE: RunState = {
  status: "idle",
  processed: 0,
  total: 0,
  transportError: false,
};

/**
 * Reads the pending payload from sessionStorage, runs organiseBatches,
 * and streams the cumulative result back into sessionStorage.
 *
 * Returns `{ status: "idle" }` when there is no pending AI payload for this capture.
 */
export function useAiOrganise(captureId: string | null): AiOrganiseState {
  const [runState, setRunState] = useState<RunState>(IDLE_STATE);
  const abortRef = useRef<AbortController | null>(null);

  function cancel() {
    abortRef.current?.abort("user-cancel");
  }

  useEffect(() => {
    if (!captureId) return;

    const key = `pending:${captureId}`;
    const raw = sessionStorage.getItem(key);
    if (!raw) return; // no pending AI payload — review page will use existing drafts

    let payload: PendingPayload;
    try {
      payload = JSON.parse(raw) as PendingPayload;
    } catch {
      sessionStorage.removeItem(key);
      return;
    }
    if (payload.mode !== "ai") return;

    sessionStorage.removeItem(key);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    // Seed an empty result so the review page can render immediately.
    const seed: OrganiseResult = {
      drafts: [],
      needsReview: [],
      linesIn: payload.chunks.length,
      itemsOut: 0,
      captureId,
    };
    sessionStorage.setItem(`drafts:${captureId}`, JSON.stringify(seed));

    // Kick off the async run. State updates happen in the async callback (not
    // synchronously in the effect body), satisfying react-hooks/set-state-in-effect.
    const captureIdSnapshot = captureId;
    const payloadSnapshot = payload;

    (async () => {
      setRunState({ status: "running", total: payloadSnapshot.chunks.length, processed: 0, transportError: false });

      const settings = await getSettings();
      const baseUrlResult = validateBaseUrl(
        settings.ollamaBaseUrl ?? "http://127.0.0.1:11434"
      );
      if (!baseUrlResult.ok) {
        setRunState((prev) => ({ ...prev, status: "error" }));
        return;
      }
      const model = settings.ollamaModel ?? "";
      if (!model) {
        setRunState((prev) => ({ ...prev, status: "error" }));
        return;
      }

      const chat = createOllamaChat(baseUrlResult.origin, model);
      const now = new Date(payloadSnapshot.now);

      // Accumulate across batches for the final merged result.
      const allDrafts: DraftItem[] = [];
      const allNeedsReview: NeedsReview[] = [];
      let itemsOut = 0;
      let hadTransportError = false;

      try {
        for await (const batch of organiseBatches({
          chunks: payloadSnapshot.chunks,
          now,
          captureId: captureIdSnapshot,
          chat,
          signal: ctrl.signal,
          batchSize: 5,
        })) {
          allDrafts.push(...batch.drafts);
          allNeedsReview.push(...batch.needsReview);
          itemsOut += batch.itemsOut;

          if (batch.transportError) hadTransportError = true;

          const linesProcessed = batch.linesIn;
          setRunState((prev) => ({
            ...prev,
            processed: prev.processed + linesProcessed,
            transportError: prev.transportError || !!batch.transportError,
          }));

          // Update sessionStorage incrementally so the review page can render results.
          const partial: OrganiseResult = {
            drafts: allDrafts,
            needsReview: allNeedsReview,
            linesIn: payloadSnapshot.chunks.length,
            itemsOut,
            captureId: captureIdSnapshot,
          };
          sessionStorage.setItem(
            `drafts:${captureIdSnapshot}`,
            JSON.stringify(partial)
          );
        }
      } catch {
        // Should not happen (generator catches everything), but protect the UI.
        hadTransportError = true;
        setRunState((prev) => ({ ...prev, transportError: true }));
      }

      setRunState((prev) => ({
        ...prev,
        status: "done",
        transportError: prev.transportError || hadTransportError,
      }));
    })();

    return () => {
      ctrl.abort("unmount");
    };
  }, [captureId]);

  return {
    status: runState.status,
    processed: runState.processed,
    total: runState.total,
    transportError: runState.transportError,
    cancel,
  };
}

/**
 * Returns a nanoid-based capture ID.
 * Re-exported here so CaptureBox doesn't need to import nanoid directly.
 */
export function newCaptureId(): string {
  return nanoid();
}
