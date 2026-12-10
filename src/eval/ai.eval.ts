/**
 * AI eval script — runs the sample fixture against the real local Ollama model.
 *
 * Usage:
 *   npm run eval:ai
 *
 * Reads environment variables:
 *   OLLAMA_BASE_URL  (default: http://127.0.0.1:11434)
 *   OLLAMA_MODEL     (required; no default to prevent silent misconfiguration)
 *
 * Prints PASS/FAIL per fixture line, batch origins, and total elapsed time.
 * This is NOT part of the main test suite (vitest.config.mts excludes src/eval/).
 */

import { describe, it, expect, beforeAll } from "vitest";
import { FIXTURE_LINES, SAMPLE_INPUT } from "@/tests/fixtures/sample-input";
import { splitInput } from "@/lib/organise/split";
import { organiseBatches } from "@/lib/ai/organise";
import { createOllamaChat } from "@/lib/ai/ollama";
import { validateBaseUrl } from "@/lib/ai/baseUrl";
import type { DraftItem, NeedsReview } from "@/lib/schemas";
import type { BatchResult } from "@/lib/ai/organise";

// ---- Config ----

const BASE_URL = process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_MODEL ?? "";

// ---- Helpers ----

function banner(msg: string) {
  console.log(`\n${"─".repeat(60)}\n  ${msg}\n${"─".repeat(60)}`);
}

function padEnd(s: string, n: number) {
  return (s + " ".repeat(n)).slice(0, n);
}

// ---- Eval suite ----

describe("eval:ai — real Ollama model", () => {
  beforeAll(() => {
    if (!MODEL) {
      throw new Error(
        "OLLAMA_MODEL environment variable is required.\n" +
          "Example: OLLAMA_MODEL=llama3.2 npm run eval:ai\n" +
          "List installed models: ollama list"
      );
    }

    const urlResult = validateBaseUrl(BASE_URL);
    if (!urlResult.ok) {
      throw new Error(`Invalid OLLAMA_BASE_URL: ${urlResult.reason}`);
    }

    banner(`eval:ai  model=${MODEL}  base=${BASE_URL}`);
  });

  it(
    "organises SAMPLE_INPUT and meets fixture expectations",
    async () => {
      const urlResult = validateBaseUrl(BASE_URL);
      if (!urlResult.ok) throw new Error(urlResult.reason);

      const chat = createOllamaChat(urlResult.origin, MODEL);
      const chunks = splitInput(SAMPLE_INPUT);
      const captureId = "eval-run";
      const now = new Date();

      const startMs = Date.now();
      const batches: BatchResult[] = [];

      for await (const batch of organiseBatches({
        chunks,
        now,
        captureId,
        chat,
        batchSize: 5,
        timeoutMs: 300_000, // 5 min per batch for slow CPU models
      })) {
        batches.push(batch);
        process.stdout.write(
          `  batch ${batch.batchIndex}  origin=${batch.origin}  ` +
            `linesIn=${batch.linesIn}  itemsOut=${batch.itemsOut}\n`
        );
      }

      const elapsedMs = Date.now() - startMs;

      // Build a flat index → result map
      const allDrafts: DraftItem[] = batches.flatMap((b) => b.drafts);
      const allNeedsReview: NeedsReview[] = batches.flatMap((b) => b.needsReview);

      // Map source text → result for fixture lookup
      const bySource = new Map<string, DraftItem | NeedsReview>();
      for (const d of allDrafts)
        bySource.set(d.sourceText, d);
      for (const nr of allNeedsReview)
        bySource.set(nr.sourceText, nr);

      banner("Results");

      let passed = 0;
      let failed = 0;

      for (const fixture of FIXTURE_LINES) {
        const result = bySource.get(fixture.input);
        const checks: string[] = [];
        let ok = true;

        if (!result) {
          checks.push("MISSING");
          ok = false;
        } else {
          const isDraft = "type" in result;
          const isReview = !isDraft;

          if (fixture.expectedType === "review") {
            if (!isReview) {
              checks.push(`expected review, got ${(result as DraftItem).type}`);
              ok = false;
            } else {
              checks.push("review ✓");
            }
          } else {
            if (!isDraft) {
              checks.push("expected draft, got review");
              ok = false;
            } else {
              const draft = result as DraftItem;
              if (draft.type !== fixture.expectedType) {
                checks.push(`type: expected ${fixture.expectedType}, got ${draft.type}`);
                ok = false;
              } else {
                checks.push(`type=${draft.type} ✓`);
              }
              if (fixture.expectedCategory) {
                if (draft.category !== fixture.expectedCategory) {
                  checks.push(
                    `cat: expected ${fixture.expectedCategory}, got ${draft.category ?? "none"}`
                  );
                  ok = false;
                } else {
                  checks.push(`cat=${draft.category} ✓`);
                }
              }
              if (fixture.hasDate) {
                if (!draft.date && !draft.dueDate) {
                  checks.push("expected date, got none");
                  ok = false;
                } else {
                  checks.push("date ✓");
                }
              }
              if (fixture.hasTime) {
                if (!draft.startTime && !draft.time) {
                  checks.push("expected time, got none");
                  ok = false;
                } else {
                  checks.push("time ✓");
                }
              }
              if (fixture.hasDuration) {
                if (!draft.durationMin) {
                  checks.push("expected duration, got none");
                  ok = false;
                } else {
                  checks.push(`dur=${draft.durationMin} ✓`);
                }
              }
              if (fixture.hasCondition) {
                if (!draft.condition) {
                  checks.push("expected condition, got none");
                  ok = false;
                } else {
                  checks.push("condition ✓");
                }
              }
              if (fixture.hasDependency) {
                if (!draft.dependency) {
                  checks.push("expected dependency, got none");
                  ok = false;
                } else {
                  checks.push("dep ✓");
                }
              }
              if (fixture.listName) {
                if (draft.listName !== fixture.listName) {
                  checks.push(`listName: expected ${fixture.listName}, got ${draft.listName ?? "none"}`);
                  ok = false;
                } else {
                  checks.push(`list=${draft.listName} ✓`);
                }
              }
            }
          }
        }

        if (ok) passed++; else failed++;

        console.log(
          `${ok ? "✓" : "✗"} ${padEnd(fixture.input, 40)} | ${checks.join(", ")}`
        );
      }

      banner(`Summary`);
      console.log(
        `  Passed: ${passed}/${FIXTURE_LINES.length}  ` +
          `Failed: ${failed}/${FIXTURE_LINES.length}`
      );
      console.log(`  Batch origins: ${batches.map((b) => b.origin).join(", ")}`);
      console.log(`  Elapsed: ${(elapsedMs / 1000).toFixed(1)}s`);
      console.log();

      // Invariant check
      const totalIn = batches.reduce((acc, b) => acc + b.linesIn, 0);
      const totalOut = batches.reduce((acc, b) => acc + b.itemsOut, 0);
      expect(totalIn).toBe(chunks.length);
      expect(totalOut).toBe(chunks.length);
    },
    // 10 minutes total — CPU inference is slow
    600_000
  );
});
