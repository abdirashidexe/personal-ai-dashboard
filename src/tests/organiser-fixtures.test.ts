/**
 * Runs the rules-based organiser against both fixture sets and asserts the
 * expected output for each line.
 *
 * Lines that the rules engine cannot yet handle are marked `test.fails` with
 * an inline comment explaining what the engine currently produces.
 */

import { describe, test, expect } from "vitest";
import { organise } from "@/lib/organise";
import type { DraftItem, OrganiseResult } from "@/lib/schemas";
import { FIXTURE_LINES } from "./fixtures/sample-input";
import { HARD_FIXTURE_LINES } from "./fixtures/hard-input";
import type { FixtureLine } from "./fixtures/sample-input";

// Fixed "now" shared with rules.test.ts
const NOW = new Date("2024-11-20T10:00:00");

// ── Assertion helper ─────────────────────────────────────────────────────────

function assertFixture(fixture: FixtureLine, result: OrganiseResult) {
  if (fixture.expectedType === "review") {
    expect(result.needsReview).toHaveLength(1);
    expect(result.drafts).toHaveLength(0);
    return;
  }

  expect(result.drafts).toHaveLength(1);
  const draft = result.drafts[0] as DraftItem;

  expect(draft.type).toBe(fixture.expectedType);

  if (fixture.expectedCategory !== undefined) {
    expect(draft.category).toBe(fixture.expectedCategory);
  }

  if (fixture.hasDate) {
    expect(!!draft.dueDate || !!draft.date).toBe(true);
  }

  if (fixture.hasTime) {
    expect(!!draft.startTime || !!draft.time).toBe(true);
  }

  if (fixture.hasDuration) {
    expect(draft.durationMin).toBeDefined();
    expect(draft.durationMin!).toBeGreaterThan(0);
  } else {
    expect(draft.durationMin).toBeUndefined();
  }

  if (fixture.hasCondition) {
    expect(draft.condition).toBeDefined();
    expect(draft.condition!.text).toBeTruthy();
  }

  if (fixture.hasDependency) {
    expect(draft.dependency).toBeDefined();
    expect(draft.dependency!.text).toBeTruthy();
  }

  if (fixture.listName) {
    expect(draft.listName).toBe(fixture.listName);
  }
}

// ── Original 19 — all pass ────────────────────────────────────────────────────

describe("rules organiser — original fixture (19 lines)", () => {
  for (const fixture of FIXTURE_LINES) {
    test(`${fixture.input.slice(0, 55)} — ${fixture.note}`, () => {
      const result = organise(fixture.input, NOW);
      assertFixture(fixture, result);
    });
  }
});

// ── Harder 14 — lines 1–12 are known failures ────────────────────────────────
//
// Each test.fails call documents what the rules engine currently produces.
// When a future rule improvement makes a line pass, replace test.fails with
// test and remove the comment.

describe("rules organiser — harder fixture (14 lines)", () => {
  // 1. "every morning" not recognised as a routine trigger → task with duration
  test.fails("Meditate every morning for 10 mins — rules gives task, expected routine", () => {
    assertFixture(HARD_FIXTURE_LINES[0], organise(HARD_FIXTURE_LINES[0].input, NOW));
  });

  // 2. "every Friday" not in routine patterns; Friday + 3pm → event
  test.fails("Team retrospective every Friday at 3pm — rules gives event, expected routine", () => {
    assertFixture(HARD_FIXTURE_LINES[1], organise(HARD_FIXTURE_LINES[1].input, NOW));
  });

  // 3. Multi-step verb list → project; rules produces plain task
  test.fails("Research, compare and book flights to London — rules gives task, expected project", () => {
    assertFixture(HARD_FIXTURE_LINES[2], organise(HARD_FIXTURE_LINES[2].input, NOW));
  });

  // 4. No project heuristic; no work keyword in text → task, no category
  test.fails("Build a launch plan for the new feature — rules gives task/no-cat, expected project/work", () => {
    assertFixture(HARD_FIXTURE_LINES[3], organise(HARD_FIXTURE_LINES[3].input, NOW));
  });

  // 5. get…from the market doesn't match the shop/store pattern → plain task
  test.fails("Get some fruit and veggies from the market — rules gives task, expected list_item", () => {
    assertFixture(HARD_FIXTURE_LINES[4], organise(HARD_FIXTURE_LINES[4].input, NOW));
  });

  // 6. 'routine' in text is not a trigger keyword; dhikr gives religious cat but type=task
  test.fails("Morning Dhikr routine — rules gives task (religious cat), expected routine", () => {
    assertFixture(HARD_FIXTURE_LINES[5], organise(HARD_FIXTURE_LINES[5].input, NOW));
  });

  // 7. 'interview' not in work keywords → category undefined
  test.fails("Interview prep: practice behavioral questions — no work category", () => {
    assertFixture(HARD_FIXTURE_LINES[6], organise(HARD_FIXTURE_LINES[6].input, NOW));
  });

  // 8. 'passport'/'renew' not in errands keywords → category undefined
  test.fails("Need to renew my passport — no errands category", () => {
    assertFixture(HARD_FIXTURE_LINES[7], organise(HARD_FIXTURE_LINES[7].input, NOW));
  });

  // 9. 'sprint'/'planning' not in work keywords → category undefined
  test.fails("Sprint planning next Monday at 10am — no work category", () => {
    assertFixture(HARD_FIXTURE_LINES[8], organise(HARD_FIXTURE_LINES[8].input, NOW));
  });

  // 10. 'work' in book title fires work keyword → category=work, expected personal
  test.fails("Finish reading Deep Work by end of week — wrong category (work, not personal)", () => {
    assertFixture(HARD_FIXTURE_LINES[9], organise(HARD_FIXTURE_LINES[9].input, NOW));
  });

  // 11. No project heuristic; finance cat ok but type=task
  test.fails("Set up my investment portfolio tracker — rules gives task, expected project", () => {
    assertFixture(HARD_FIXTURE_LINES[10], organise(HARD_FIXTURE_LINES[10].input, NOW));
  });

  // 12. 'video'/'call'/'team' not in work keywords → category undefined
  test.fails("Video call with the team at 2pm on Saturday — no work category", () => {
    assertFixture(HARD_FIXTURE_LINES[11], organise(HARD_FIXTURE_LINES[11].input, NOW));
  });

  // 13. Buy protein powder — PASS
  test("Buy protein powder — list_item with shopping (rules handles)", () => {
    assertFixture(HARD_FIXTURE_LINES[12], organise(HARD_FIXTURE_LINES[12].input, NOW));
  });

  // 14. Doctor's appointment on Thursday — PASS
  test("Doctor's appointment on Thursday — task with date (rules handles)", () => {
    assertFixture(HARD_FIXTURE_LINES[13], organise(HARD_FIXTURE_LINES[13].input, NOW));
  });
});
