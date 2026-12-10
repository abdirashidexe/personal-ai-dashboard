import { describe, it, expect, vi } from "vitest";
import { organiseBatches } from "@/lib/ai/organise";
import type { BatchResult, ChatFn, ChatRequest } from "@/lib/ai/organise";
import type { Chunk } from "@/lib/organise/split";

// ---- Helpers ----

function chunk(index: number, source: string): Chunk {
  return { index, source };
}

function chatReturning(items: unknown[]): ChatFn {
  return vi.fn().mockResolvedValue(JSON.stringify({ items }));
}

async function collect(
  gen: AsyncGenerator<BatchResult>
): Promise<BatchResult[]> {
  const results: BatchResult[] = [];
  for await (const r of gen) results.push(r);
  return results;
}

const NOW = new Date("2026-12-10T08:00:00");

// ---- Tests ----

describe("organiseBatches — good batch", () => {
  it("produces one AI batch result for a valid response", async () => {
    const chunks = [chunk(0, "Buy milk"), chunk(1, "Go to gym tomorrow")];
    const chat = chatReturning([
      { i: 0, t: "list_item", ti: "Buy milk", ln: "Shopping" },
      { i: 1, t: "task", ti: "Go to gym", d: "2026-12-11" },
    ]);

    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat, batchSize: 5 })
    );

    expect(results).toHaveLength(1);
    expect(results[0].origin).toBe("ai");
    expect(results[0].drafts).toHaveLength(2);
    expect(results[0].needsReview).toHaveLength(0);
    expect(results[0].linesIn).toBe(2);
    expect(results[0].itemsOut).toBe(2);
  });

  it("sets origin:ai on each draft", async () => {
    const chunks = [chunk(0, "task A")];
    const chat = chatReturning([{ i: 0, t: "task", ti: "task A" }]);
    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat })
    );
    expect(results[0].drafts[0].origin).toBe("ai");
  });

  it("always uses chunk.source as sourceText, never model ti", async () => {
    const chunks = [chunk(0, "original wording")];
    const chat = chatReturning([
      { i: 0, t: "task", ti: "AI rephrased version" },
    ]);
    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat })
    );
    expect(results[0].drafts[0].sourceText).toBe("original wording");
    expect(results[0].drafts[0].title).toBe("AI rephrased version");
  });
});

describe("organiseBatches — partly invalid / missing / duplicate items", () => {
  it("converts missing index to NeedsReview (never dropped)", async () => {
    // Batch has 3 chunks but model only returns item for index 0
    const chunks = [chunk(0, "A"), chunk(1, "B"), chunk(2, "C")];
    const chat = chatReturning([{ i: 0, t: "task", ti: "A" }]);

    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat, batchSize: 5 })
    );

    expect(results[0].drafts).toHaveLength(1);
    expect(results[0].needsReview).toHaveLength(2);
    expect(results[0].linesIn).toBe(3);
    expect(results[0].itemsOut).toBe(3); // invariant
  });

  it("converts invalid Zod item to NeedsReview", async () => {
    const chunks = [chunk(0, "A"), chunk(1, "B")];
    const chat = chatReturning([
      { i: 0, t: "task", ti: "A" },
      { i: 1, t: "INVALID_ENUM", ti: "B" }, // bad type enum → Zod rejects
    ]);

    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat, batchSize: 5 })
    );

    expect(results[0].drafts).toHaveLength(1);
    expect(results[0].needsReview).toHaveLength(1);
    expect(results[0].itemsOut).toBe(2);
  });

  it("ignores duplicate indices — first valid wins, rest dropped; all chunks accounted for", async () => {
    const chunks = [chunk(0, "A"), chunk(1, "B")];
    const chat = chatReturning([
      { i: 0, t: "task", ti: "first" },
      { i: 0, t: "task", ti: "duplicate" }, // duplicate index — ignored
      { i: 1, t: "task", ti: "B" },
    ]);

    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat, batchSize: 5 })
    );

    expect(results[0].drafts).toHaveLength(2);
    expect(results[0].drafts[0].title).toBe("first");
    expect(results[0].itemsOut).toBe(2);
  });
});

describe("organiseBatches — garbage response (retry + fallback)", () => {
  it("retries exactly once then falls back to basic", async () => {
    const chunks = [chunk(0, "task A")];
    let callCount = 0;
    const chat: ChatFn = vi.fn(() => {
      callCount++;
      return Promise.resolve("not valid json at all");
    });

    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat, batchSize: 5 })
    );

    expect(callCount).toBe(2); // exactly one retry
    expect(results[0].origin).toBe("basic");
    expect(results[0].linesIn).toBe(1);
    expect(results[0].itemsOut).toBe(1);
  });

  it("falls back on empty items array (no valid items)", async () => {
    const chunks = [chunk(0, "task A"), chunk(1, "task B")];
    const chat: ChatFn = vi.fn().mockResolvedValue(
      JSON.stringify({ items: [] })
    );

    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat, batchSize: 5 })
    );

    expect(results[0].origin).toBe("basic");
    expect(results[0].itemsOut).toBe(2);
  });
});

describe("organiseBatches — timeout", () => {
  it("falls back after both attempts time out", async () => {
    const chunks = [chunk(0, "A"), chunk(1, "B")];
    const timeoutMs = 60;

    const chat: ChatFn = vi.fn((req: ChatRequest) => {
      return new Promise<string>((_, reject) => {
        req.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError"))
        );
        // Never resolves naturally
      });
    });

    const results = await collect(
      organiseBatches({
        chunks,
        now: NOW,
        captureId: "cap1",
        chat,
        batchSize: 5,
        timeoutMs,
      })
    );

    expect(chat).toHaveBeenCalledTimes(2);
    expect(results[0].origin).toBe("basic");
    expect(results[0].itemsOut).toBe(2);
  }, 10_000);
});

describe("organiseBatches — user cancel", () => {
  it("flushes remaining batches to basic when signal is aborted", async () => {
    const chunks = [chunk(0, "A"), chunk(1, "B"), chunk(2, "C"), chunk(3, "D")];
    const ctrl = new AbortController();
    let callCount = 0;

    const chat: ChatFn = vi.fn(() => {
      callCount++;
      if (callCount === 1) {
        // Abort signal mid-first-batch (after the promise settles)
        ctrl.abort("user-cancel");
      }
      return Promise.resolve(
        JSON.stringify({
          items: [
            { i: 0, t: "task", ti: "A" },
            { i: 1, t: "task", ti: "B" },
          ],
        })
      );
    });

    const results = await collect(
      organiseBatches({
        chunks,
        now: NOW,
        captureId: "cap1",
        chat,
        batchSize: 2,
        signal: ctrl.signal,
      })
    );

    expect(results).toHaveLength(2);
    expect(results[0].origin).toBe("ai"); // first batch processed before cancel
    expect(results[1].origin).toBe("basic"); // second batch went to basic
    expect(callCount).toBe(1); // chat not called for cancelled batch

    const totalIn = results.reduce((acc, r) => acc + r.linesIn, 0);
    const totalOut = results.reduce((acc, r) => acc + r.itemsOut, 0);
    expect(totalIn).toBe(4);
    expect(totalOut).toBe(4);
  });
});

describe("organiseBatches — network TypeError", () => {
  it("marks transport dead and uses basic for all subsequent batches", async () => {
    const chunks = [chunk(0, "A"), chunk(1, "B"), chunk(2, "C"), chunk(3, "D")];
    let callCount = 0;

    const chat: ChatFn = vi.fn(() => {
      callCount++;
      if (callCount === 1) {
        return Promise.resolve(
          JSON.stringify({
            items: [
              { i: 0, t: "task", ti: "A" },
              { i: 1, t: "task", ti: "B" },
            ],
          })
        );
      }
      // Second call: network error
      return Promise.reject(new TypeError("Failed to fetch"));
    });

    const results = await collect(
      organiseBatches({
        chunks,
        now: NOW,
        captureId: "cap1",
        chat,
        batchSize: 2,
      })
    );

    expect(results).toHaveLength(2);
    expect(results[0].origin).toBe("ai");
    expect(results[0].transportError).toBeUndefined();
    expect(results[1].origin).toBe("basic");
    expect(results[1].transportError).toBe(true);

    // Chat is not retried after a TypeError
    expect(callCount).toBe(2);
  });
});

describe("organiseBatches — invented-value guard", () => {
  it("discards d/st/du when source has no temporal tokens", async () => {
    // Source has no digits, no "today", no weekday names, etc.
    const chunks = [chunk(0, "Meet with boss")];
    const chat = chatReturning([
      {
        i: 0,
        t: "task",
        ti: "Meet with boss",
        d: "2026-12-15", // invented
        st: "09:00",     // invented
        du: 60,          // invented
      },
    ]);

    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat })
    );

    const draft = results[0].drafts[0];
    expect(draft.date).toBeUndefined();
    expect(draft.dueDate).toBeUndefined();
    expect(draft.startTime).toBeUndefined();
    expect(draft.durationMin).toBeUndefined();
  });

  it("keeps d/du when source has a temporal token (digit)", async () => {
    // "2 hours" contains a digit
    const chunks = [chunk(0, "Work on report for 2 hours")];
    const chat = chatReturning([
      { i: 0, t: "task", ti: "Work on report for 2 hours", du: 120 },
    ]);

    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat })
    );

    expect(results[0].drafts[0].durationMin).toBe(120);
  });

  it("keeps d when source contains 'tomorrow'", async () => {
    const chunks = [chunk(0, "Go to gym tomorrow")];
    const chat = chatReturning([
      { i: 0, t: "task", ti: "Go to gym tomorrow", d: "2026-12-11" },
    ]);

    const results = await collect(
      organiseBatches({ chunks, now: NOW, captureId: "cap1", chat })
    );

    expect(results[0].drafts[0].dueDate).toBe("2026-12-11");
  });
});

describe("organiseBatches — invariant across multiple batches", () => {
  it("linesIn === itemsOut for each batch and total across 12 chunks", async () => {
    const chunks = Array.from({ length: 12 }, (_, i) => chunk(i, `task ${i}`));

    const chat: ChatFn = vi.fn((req: ChatRequest) => {
      // Extract requested indices from the user message
      const userMsg =
        req.messages.find((m) => m.role === "user")?.content ?? "";
      const match = userMsg.match(/Output items only for indices: (.+)/);
      const indices = match ? match[1].split(", ").map(Number) : [];

      return Promise.resolve(
        JSON.stringify({
          items: indices.map((i) => ({ i, t: "task", ti: `task ${i}` })),
        })
      );
    });

    let totalIn = 0;
    let totalOut = 0;

    for await (const batch of organiseBatches({
      chunks,
      now: NOW,
      captureId: "cap1",
      chat,
      batchSize: 5,
    })) {
      expect(batch.linesIn).toBe(batch.itemsOut);
      totalIn += batch.linesIn;
      totalOut += batch.itemsOut;
    }

    expect(totalIn).toBe(12);
    expect(totalOut).toBe(12);
  });

  it("empty chunks produces no results", async () => {
    const chat: ChatFn = vi.fn();
    const results = await collect(
      organiseBatches({ chunks: [], now: NOW, captureId: "cap1", chat })
    );
    expect(results).toHaveLength(0);
    expect(chat).not.toHaveBeenCalled();
  });
});
