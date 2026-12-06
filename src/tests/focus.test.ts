import { describe, it, expect } from "vitest";
import {
  elapsedMs,
  formatDuration,
  formatTotal,
  periodRange,
  shiftAnchor,
  filterSessions,
  totalMs,
  groupByDay,
  periodLabel,
} from "@/lib/focus";
import type { FocusSession } from "@/lib/schemas";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeSession(overrides: Partial<FocusSession> = {}): FocusSession {
  return {
    id: "s1",
    title: "Test",
    status: "finished",
    startedAt: "2026-11-20T08:00:00.000Z",
    runningSince: null,
    accumulatedMs: 0,
    finishedAt: "2026-11-20T09:00:00.000Z",
    durationMs: 3_600_000, // 1 hour
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// elapsedMs
// ---------------------------------------------------------------------------

describe("elapsedMs", () => {
  it("returns durationMs for a finished session", () => {
    const s = makeSession({ durationMs: 5_000, accumulatedMs: 1_000 });
    expect(elapsedMs(s)).toBe(5_000);
  });

  it("returns accumulatedMs when paused (runningSince null)", () => {
    const s = makeSession({
      status: "paused",
      accumulatedMs: 10_000,
      runningSince: null,
      durationMs: undefined,
      finishedAt: undefined,
    });
    expect(elapsedMs(s)).toBe(10_000);
  });

  it("adds live time to accumulatedMs when running", () => {
    const startIso = "2026-11-20T10:00:00.000Z";
    const now = new Date("2026-11-20T10:00:30.000Z"); // 30 s later
    const s = makeSession({
      status: "running",
      accumulatedMs: 5_000,
      runningSince: startIso,
      durationMs: undefined,
      finishedAt: undefined,
    });
    expect(elapsedMs(s, now)).toBe(35_000);
  });

  it("survives a pause-resume cycle", () => {
    // Phase 1: ran 60 s then paused (accumulatedMs = 60 000)
    // Phase 2: resumed and ran another 30 s
    const resumeIso = "2026-11-20T10:01:00.000Z";
    const now = new Date("2026-11-20T10:01:30.000Z");
    const s = makeSession({
      status: "running",
      accumulatedMs: 60_000,
      runningSince: resumeIso,
      durationMs: undefined,
      finishedAt: undefined,
    });
    expect(elapsedMs(s, now)).toBe(90_000);
  });
});

// ---------------------------------------------------------------------------
// formatDuration
// ---------------------------------------------------------------------------

describe("formatDuration", () => {
  it("formats 0 ms as 0:00:00", () => {
    expect(formatDuration(0)).toBe("0:00:00");
  });

  it("formats exactly 1 hour", () => {
    expect(formatDuration(3_600_000)).toBe("1:00:00");
  });

  it("formats 1h 5m 9s", () => {
    expect(formatDuration((3600 + 309) * 1000)).toBe("1:05:09");
  });

  it("handles negative values gracefully (clamps to 0)", () => {
    expect(formatDuration(-1000)).toBe("0:00:00");
  });
});

// ---------------------------------------------------------------------------
// formatTotal
// ---------------------------------------------------------------------------

describe("formatTotal", () => {
  it("shows 0m for zero", () => {
    expect(formatTotal(0)).toBe("0m");
  });

  it("shows only minutes when < 60m", () => {
    expect(formatTotal(30 * 60_000)).toBe("30m");
  });

  it("shows only hours when minutes are 0", () => {
    expect(formatTotal(2 * 3_600_000)).toBe("2h");
  });

  it("shows Xh Ym", () => {
    expect(formatTotal(2 * 3_600_000 + 15 * 60_000)).toBe("2h 15m");
  });
});

// ---------------------------------------------------------------------------
// periodRange — boundary checks
// ---------------------------------------------------------------------------

describe("periodRange", () => {
  it("returns null for all", () => {
    expect(periodRange("all", new Date())).toBeNull();
  });

  it("day: start is midnight, end is 23:59:59.999", () => {
    const anchor = new Date("2026-11-20T14:30:00.000");
    const r = periodRange("day", anchor)!;
    expect(r.start.getHours()).toBe(0);
    expect(r.start.getMinutes()).toBe(0);
    expect(r.end.getHours()).toBe(23);
    expect(r.end.getMinutes()).toBe(59);
  });

  it("week: starts on Sunday", () => {
    // 2026-11-20 is a Friday; the week should start on 2026-11-15 (Sunday)
    const anchor = new Date("2026-11-20T00:00:00.000");
    const r = periodRange("week", anchor)!;
    // Sunday = day 0
    expect(r.start.getDay()).toBe(0);
    // Saturday = day 6
    expect(r.end.getDay()).toBe(6);
  });

  it("week: anchor on Sunday is the start of its own week", () => {
    // 2026-11-15 is a Sunday
    const anchor = new Date("2026-11-15T00:00:00.000");
    const r = periodRange("week", anchor)!;
    expect(r.start.getDate()).toBe(15);
    expect(r.end.getDate()).toBe(21); // Saturday
  });

  it("month: wraps correctly for Feb", () => {
    const anchor = new Date("2026-02-14T00:00:00.000");
    const r = periodRange("month", anchor)!;
    expect(r.start.getDate()).toBe(1);
    expect(r.end.getDate()).toBe(28); // 2026 is not a leap year
  });

  it("year: Jan 1 to Dec 31", () => {
    const anchor = new Date("2026-06-01T00:00:00.000");
    const r = periodRange("year", anchor)!;
    expect(r.start.getMonth()).toBe(0);  // January
    expect(r.end.getMonth()).toBe(11);   // December
  });
});

// ---------------------------------------------------------------------------
// shiftAnchor
// ---------------------------------------------------------------------------

describe("shiftAnchor", () => {
  const anchor = new Date("2026-11-20T00:00:00.000");

  it("does nothing for 'all'", () => {
    expect(shiftAnchor("all", anchor, 1)).toEqual(anchor);
  });

  it("shifts day forward by 1", () => {
    const next = shiftAnchor("day", anchor, 1);
    expect(next.getDate()).toBe(21);
  });

  it("shifts week backward by 1", () => {
    const prev = shiftAnchor("week", anchor, -1);
    expect(prev.getDate()).toBe(13); // 7 days earlier
  });

  it("shifts month forward by 1", () => {
    const next = shiftAnchor("month", anchor, 1);
    expect(next.getMonth()).toBe(11); // December
  });

  it("shifts year backward by 1", () => {
    const prev = shiftAnchor("year", anchor, -1);
    expect(prev.getFullYear()).toBe(2025);
  });
});

// ---------------------------------------------------------------------------
// filterSessions
// ---------------------------------------------------------------------------

describe("filterSessions", () => {
  const sessions: FocusSession[] = [
    makeSession({ id: "a", startedAt: "2026-11-15T10:00:00.000Z" }), // Sunday, week of Nov 15
    makeSession({ id: "b", startedAt: "2026-11-20T10:00:00.000Z" }), // Friday, week of Nov 15
    makeSession({ id: "c", startedAt: "2026-11-22T10:00:00.000Z" }), // Sunday, week of Nov 22
    makeSession({ id: "d", startedAt: "2026-12-01T10:00:00.000Z" }), // December
  ];

  it("returns all for 'all'", () => {
    expect(filterSessions(sessions, "all", new Date())).toHaveLength(4);
  });

  it("filters to the correct week", () => {
    // anchor on the Friday, week of Nov 15
    const anchor = new Date("2026-11-20T00:00:00.000");
    const result = filterSessions(sessions, "week", anchor);
    const ids = result.map((s) => s.id);
    expect(ids).toContain("a");
    expect(ids).toContain("b");
    expect(ids).not.toContain("c");
    expect(ids).not.toContain("d");
  });

  it("filters to the correct month", () => {
    const anchor = new Date("2026-11-01T00:00:00.000");
    const result = filterSessions(sessions, "month", anchor);
    expect(result.map((s) => s.id)).toEqual(["a", "b", "c"]);
  });

  it("filters to a specific day", () => {
    const anchor = new Date("2026-11-20T00:00:00.000");
    const result = filterSessions(sessions, "day", anchor);
    expect(result.map((s) => s.id)).toEqual(["b"]);
  });
});

// ---------------------------------------------------------------------------
// totalMs
// ---------------------------------------------------------------------------

describe("totalMs", () => {
  it("sums durationMs across sessions", () => {
    const s = [
      makeSession({ durationMs: 1_000 }),
      makeSession({ durationMs: 2_000 }),
      makeSession({ durationMs: 3_000 }),
    ];
    expect(totalMs(s)).toBe(6_000);
  });

  it("returns 0 for empty array", () => {
    expect(totalMs([])).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// groupByDay
// ---------------------------------------------------------------------------

describe("groupByDay", () => {
  it("groups sessions into days newest first", () => {
    const s = [
      makeSession({ id: "a", startedAt: "2026-11-20T08:00:00.000Z" }),
      makeSession({ id: "b", startedAt: "2026-11-20T10:00:00.000Z" }),
      makeSession({ id: "c", startedAt: "2026-11-21T08:00:00.000Z" }),
    ];
    const groups = groupByDay(s);
    expect(groups).toHaveLength(2);
    expect(groups[0].dateKey).toBe("2026-11-21");
    expect(groups[1].dateKey).toBe("2026-11-20");
    expect(groups[1].sessions.map((x) => x.id)).toEqual(["b", "a"]);
  });
});

// ---------------------------------------------------------------------------
// periodLabel
// ---------------------------------------------------------------------------

describe("periodLabel", () => {
  it("returns 'All time' for all", () => {
    expect(periodLabel("all", new Date())).toBe("All time");
  });

  it("returns the year", () => {
    expect(periodLabel("year", new Date("2026-06-01"))).toBe("2026");
  });

  it("returns month and year", () => {
    expect(periodLabel("month", new Date("2026-11-01"))).toBe("November 2026");
  });

  it("returns week label starting on the Sunday", () => {
    // anchor = Friday Nov 20, 2026 → week starts Nov 15 (Sunday)
    const label = periodLabel("week", new Date("2026-11-20T00:00:00.000"));
    expect(label).toBe("Week of Nov 15, 2026");
  });

  it("returns day label", () => {
    expect(periodLabel("day", new Date("2026-11-20T00:00:00.000"))).toBe(
      "Fri, Nov 20, 2026"
    );
  });
});
