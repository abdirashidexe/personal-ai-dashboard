/**
 * AI eval script — runs the sample fixture(s) against the real local Ollama model.
 *
 * Usage:
 *   npm run eval:ai
 *
 * Reads environment variables:
 *   OLLAMA_BASE_URL  (default: http://127.0.0.1:11434)
 *   OLLAMA_MODEL     (required; no default to prevent silent misconfiguration)
 *
 * Prints per-line PASS/FAIL, trace diagnostics for failing lines (grouped by
 * cause), rules-only baseline, and a 2×2 summary table.
 *
 * This is NOT part of the main test suite (vitest.config.mts excludes src/eval/).
 */

import { describe, it, expect, beforeAll } from "vitest";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { FIXTURE_LINES, SAMPLE_INPUT } from "@/tests/fixtures/sample-input";
import { HARD_FIXTURE_LINES, HARD_SAMPLE_INPUT } from "@/eval/fixtures/hard-input";
import { splitInput } from "@/lib/organise/split";
import { organiseBatches } from "@/lib/ai/organise";
import { createOllamaChat } from "@/lib/ai/ollama";
import { validateBaseUrl } from "@/lib/ai/baseUrl";
import { organise } from "@/lib/organise";
import type { DraftItem, NeedsReview } from "@/lib/schemas";
import type { BatchResult, TraceAttemptEvent, TraceChunkEvent } from "@/lib/ai/organise";
import type { FixtureLine } from "@/tests/fixtures/sample-input";

// ── Config ────────────────────────────────────────────────────────────────────

const BASE_URL = process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_MODEL ?? "";

// ── Helpers ───────────────────────────────────────────────────────────────────

function banner(msg: string) {
  console.log(`\n${"─".repeat(60)}\n  ${msg}\n${"─".repeat(60)}`);
}

function padEnd(s: string, n: number) {
  return (s + " ".repeat(n)).slice(0, n);
}

function formatRawItem(raw: unknown): string {
  if (!raw) return "(none)";
  try { return JSON.stringify(raw); } catch { return String(raw); }
}

// ── Scoring helper ────────────────────────────────────────────────────────────

interface ScoreResult {
  passed: number;
  failed: number;
  lines: Array<{ fixture: FixtureLine; ok: boolean; checks: string[] }>;
}

/**
 * Scores a fixture set against a source → result map.
 * When `traceMap` is provided, failing lines also print trace diagnostics.
 */
function scoreFixture(
  fixtures: FixtureLine[],
  bySource: Map<string, DraftItem | NeedsReview>,
  options: {
    label: string;
    traceMap?: Map<string, TraceChunkEvent>;
    verbose?: boolean;
  }
): ScoreResult {
  const { label, traceMap, verbose = true } = options;
  let passed = 0;
  let failed = 0;
  const lines: Array<{ fixture: FixtureLine; ok: boolean; checks: string[] }> = [];

  for (const fixture of fixtures) {
    const result = bySource.get(fixture.input);
    const checks: string[] = [];
    let ok = true;

    if (!result) {
      checks.push("MISSING (source not found in results)");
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
              checks.push(`cat: expected ${fixture.expectedCategory}, got ${draft.category ?? "none"}`);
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
    lines.push({ fixture, ok, checks });

    if (verbose) {
      console.log(
        `  ${ok ? "✓" : "✗"} ${padEnd(fixture.input, 42)} | ${checks.join(", ")}`
      );

      // ── Print trace diagnostics for failing lines ──────────────────────
      if (!ok && traceMap) {
        const te = traceMap.get(fixture.input);
        if (te) {
          if (te.rawItem) {
            console.log(`      raw model item : ${formatRawItem(te.rawItem)}`);
          }
          if (te.preguardDraft) {
            const pg = te.preguardDraft;
            console.log(`      pre-guard draft: type=${pg.type}, cat=${pg.category ?? "—"}, date=${pg.date ?? pg.dueDate ?? "—"}, time=${pg.startTime ?? pg.time ?? "—"}`);
          }
          if (te.droppedFields && te.droppedFields.length > 0) {
            console.log(`      dropped fields : ${te.droppedFields.join("; ")}`);
          }
          if (te.finalDraft) {
            const fd = te.finalDraft;
            console.log(`      after guards   : type=${fd.type}, cat=${fd.category ?? "—"}, date=${fd.date ?? fd.dueDate ?? "—"}, time=${fd.startTime ?? fd.time ?? "—"}`);
          }
          if (te.outcome === "guard-to-review") {
            console.log(`      guard-to-review: ${te.guardReview?.reason}`);
          }
        } else {
          console.log(`      (no trace — item went to basic fallback or was missing)`);
        }
      }
    }
  }

  if (verbose) {
    console.log(`\n  ${label}: ${passed}/${fixtures.length} passed`);
  }

  return { passed, failed, lines };
}

// ── Failure-cause grouper ─────────────────────────────────────────────────────

function reportCauseGroups(
  aiLines: Array<{ fixture: FixtureLine; ok: boolean; checks: string[] }>,
  traceMap: Map<string, TraceChunkEvent>,
  attemptEvents: TraceAttemptEvent[]
) {
  banner("Failure cause groups");

  const causeA: string[] = []; // category missing / dropped
  const causeB: string[] = []; // guard/schema flagging valid items as review
  const causeC: string[] = []; // wrong type classification
  const causeD: string[] = []; // index misalignment (model used wrong indices)
  const causeE: string[] = []; // expected review but got draft (no review path)
  const causeF: string[] = []; // other / unclear

  // Detect index misalignment across all attempt events
  const misalignedBatches = new Set<number>();
  for (const ae of attemptEvents) {
    if (ae.outOfBatchItems.length > 0) misalignedBatches.add(ae.batchIndex);
  }

  for (const { fixture, ok, checks } of aiLines) {
    if (ok) continue;
    const te = traceMap.get(fixture.input);
    const checkStr = checks.join("; ");

    // E: expected review but got draft
    if (checks.some((c) => c.includes("expected review"))) {
      causeE.push(`  "${fixture.input}" — ${checkStr}`);
      continue;
    }

    // B: guard sent to review but should be draft
    if (te?.outcome === "guard-to-review") {
      causeB.push(`  "${fixture.input}" — guard: ${te.guardReview?.reason}`);
      continue;
    }

    // B: missing (may be index misalignment)
    if (!te || te.outcome === "missing-index") {
      if (misalignedBatches.size > 0) {
        causeD.push(`  "${fixture.input}" — missing; batch ${te?.batchIndex ?? "?"} had out-of-batch indices`);
      } else {
        causeF.push(`  "${fixture.input}" — missing from model output`);
      }
      continue;
    }

    // A: category wrong / missing
    const catFail = checks.some((c) => c.startsWith("cat:"));
    // C: type wrong
    const typeFail = checks.some((c) => c.startsWith("type:"));

    if (typeFail) {
      causeC.push(`  "${fixture.input}" — ${checkStr}`);
    } else if (catFail) {
      const pgCat = te.preguardDraft?.category;
      causeA.push(`  "${fixture.input}" — model gave cat=${pgCat ?? "none"} → ${checkStr}`);
    } else {
      causeF.push(`  "${fixture.input}" — ${checkStr}`);
    }
  }

  const printGroup = (label: string, items: string[]) => {
    if (items.length === 0) return;
    console.log(`\n  ${label} (${items.length}):`);
    items.forEach((s) => console.log(s));
  };

  printGroup("(a) Category never output or wrong", causeA);
  printGroup("(b) Guard / schema flagging valid items as review", causeB);
  printGroup("(c) Weak type classification", causeC);
  printGroup("(d) Index misalignment (model used wrong indices)", causeD);
  printGroup("(e) No review path — item came back as draft", causeE);
  printGroup("(f) Other / unclear", causeF);

  if (misalignedBatches.size > 0) {
    console.log(
      `\n  ⚠ Batches with out-of-batch indices detected: ${[...misalignedBatches].join(", ")}`
    );
    for (const ae of attemptEvents) {
      if (ae.outOfBatchItems.length > 0) {
        const oobi = ae.outOfBatchItems.map((o) => o.modelIndex).join(", ");
        console.log(
          `    batch ${ae.batchIndex} attempt ${ae.attempt}: out-of-batch indices from model = [${oobi}]`
        );
      }
    }
  }
}

// ── Build rules-only source map ───────────────────────────────────────────────

function buildRulesMap(
  input: string,
  now: Date
): Map<string, DraftItem | NeedsReview> {
  const result = organise(input, now);
  const map = new Map<string, DraftItem | NeedsReview>();
  for (const d of result.drafts) map.set(d.sourceText, d);
  for (const nr of result.needsReview) map.set(nr.sourceText, nr);
  return map;
}

// ── Eval suite ────────────────────────────────────────────────────────────────

describe("eval:ai — real Ollama model", () => {
  beforeAll(() => {
    if (!MODEL) {
      throw new Error(
        "OLLAMA_MODEL environment variable is required.\n" +
          "Example: OLLAMA_MODEL=qwen3:8b npm run eval:ai\n" +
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
    "organises original + harder sets against fixture expectations",
    async () => {
      const urlResult = validateBaseUrl(BASE_URL);
      if (!urlResult.ok) throw new Error(urlResult.reason);

      const chat = createOllamaChat(urlResult.origin, MODEL);
      const now = new Date();

      // ── Combine both fixture inputs so AI runs in one pass ────────────────
      const combinedInput = SAMPLE_INPUT + "\n" + HARD_SAMPLE_INPUT;
      const chunks = splitInput(combinedInput);
      const captureId = "eval-run";

      // ── Trace collectors ──────────────────────────────────────────────────
      const traceMap = new Map<string, TraceChunkEvent>();
      const attemptEvents: TraceAttemptEvent[] = [];

      const startMs = Date.now();
      const batches: BatchResult[] = [];

      for await (const batch of organiseBatches({
        chunks,
        now,
        captureId,
        chat,
        batchSize: 5,
        timeoutMs: 300_000,
        onTrace(event) {
          if (event.kind === "attempt") {
            attemptEvents.push(event);
          } else if (event.kind === "chunk") {
            traceMap.set(event.source, event);
          }
        },
      })) {
        batches.push(batch);
        process.stdout.write(
          `  batch ${batch.batchIndex}  origin=${batch.origin}  ` +
            `linesIn=${batch.linesIn}  itemsOut=${batch.itemsOut}\n`
        );
      }

      const elapsedMs = Date.now() - startMs;

      // ── Build AI source → result map ──────────────────────────────────────
      const allDrafts: DraftItem[] = batches.flatMap((b) => b.drafts);
      const allNeedsReview: NeedsReview[] = batches.flatMap((b) => b.needsReview);

      const aiBySource = new Map<string, DraftItem | NeedsReview>();
      for (const d of allDrafts) aiBySource.set(d.sourceText, d);
      for (const nr of allNeedsReview) aiBySource.set(nr.sourceText, nr);

      // ── Score AI on both fixtures ─────────────────────────────────────────
      banner("AI — Original 19");
      const aiOriginal = scoreFixture(FIXTURE_LINES, aiBySource, {
        label: "AI / original-19",
        traceMap,
        verbose: true,
      });

      banner("AI — Harder 14");
      const aiHarder = scoreFixture(HARD_FIXTURE_LINES, aiBySource, {
        label: "AI / harder-14",
        traceMap,
        verbose: true,
      });

      // ── Rules-only baseline ───────────────────────────────────────────────
      const rulesOriginalMap = buildRulesMap(SAMPLE_INPUT, now);
      const rulesHarderMap  = buildRulesMap(HARD_SAMPLE_INPUT, now);

      banner("Rules — Original 19");
      const rulesOriginal = scoreFixture(FIXTURE_LINES, rulesOriginalMap, {
        label: "Rules / original-19",
        verbose: true,
      });

      banner("Rules — Harder 14");
      const rulesHarder = scoreFixture(HARD_FIXTURE_LINES, rulesHarderMap, {
        label: "Rules / harder-14",
        verbose: true,
      });

      // ── Failure cause groups (AI, original set) ───────────────────────────
      reportCauseGroups(aiOriginal.lines, traceMap, attemptEvents);

      // ── 2×2 summary ───────────────────────────────────────────────────────
      banner("Summary");
      const pad = (n: number, d: number) => String(n).padStart(2) + "/" + d;
      console.log("                   | Original 19 | Harder 14 |");
      console.log(
        `  AI + guards       |     ${pad(aiOriginal.passed, 19)}    |    ${pad(aiHarder.passed, 14)}   |`
      );
      console.log(
        `  Rules only        |     ${pad(rulesOriginal.passed, 19)}    |    ${pad(rulesHarder.passed, 14)}   |`
      );
      console.log();
      console.log(`  Batch origins : ${batches.map((b) => b.origin).join(", ")}`);
      console.log(`  Elapsed       : ${(elapsedMs / 1000).toFixed(1)} s`);
      console.log();

      // ── Write compact JSON summary for easy reading ───────────────────────
      try {
        const summaryPath = resolve(process.cwd(), "eval_summary.json");
        const failingOriginal = aiOriginal.lines.filter((l) => !l.ok)
          .map((l) => ({ input: l.fixture.input, checks: l.checks }));
        const failingHarder = aiHarder.lines.filter((l) => !l.ok)
          .map((l) => ({ input: l.fixture.input, checks: l.checks }));
        writeFileSync(summaryPath, JSON.stringify({
          ai:    { original: { passed: aiOriginal.passed,   total: FIXTURE_LINES.length },
                   harder:   { passed: aiHarder.passed,     total: HARD_FIXTURE_LINES.length } },
          rules: { original: { passed: rulesOriginal.passed, total: FIXTURE_LINES.length },
                   harder:   { passed: rulesHarder.passed,  total: HARD_FIXTURE_LINES.length } },
          elapsedMs,
          batchOrigins: batches.map((b) => b.origin),
          failingOriginal,
          failingHarder,
        }, null, 2));
      } catch { /* non-fatal */ }

      // ── Invariant ─────────────────────────────────────────────────────────
      const totalIn  = batches.reduce((acc, b) => acc + b.linesIn,  0);
      const totalOut = batches.reduce((acc, b) => acc + b.itemsOut, 0);
      expect(totalIn).toBe(chunks.length);
      expect(totalOut).toBe(chunks.length);


      // ── Pass / fail assertions ────────────────────────────────────────────
      expect(
        aiOriginal.passed,
        `AI should score at least 15/19 on the original fixture`
      ).toBeGreaterThanOrEqual(15);

      expect(
        aiHarder.passed,
        `AI should beat rules on the harder fixture (rules=${rulesHarder.passed})`
      ).toBeGreaterThan(rulesHarder.passed);
    },
    // 15 minutes total — slow CPU inference for two fixture sets
    900_000
  );
});
