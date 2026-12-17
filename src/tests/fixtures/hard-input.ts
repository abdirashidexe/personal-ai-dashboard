/**
 * HARDER FIXTURE — inputs that the rules-based organiser does not fully handle.
 *
 * These lines were chosen so the rules engine fails on at least one check per
 * line, making them useful regression targets for future rule improvements.
 *
 * Rules-baseline expected score: 2 / 14 (lines 13 & 14)
 * Lines 1–12 are marked test.fails in organiser-fixtures.test.ts with an
 * explanation of what the rules engine currently produces vs. what is expected.
 *
 * | # | Input                                           | Rules fails on       |
 * |---|------------------------------------------------|----------------------|
 * | 1 | Meditate every morning for 10 mins             | type (task, not routine) |
 * | 2 | Team retrospective every Friday at 3pm         | type (event, not routine) |
 * | 3 | Research, compare and book flights to London   | type (task, not project) |
 * | 4 | Build a launch plan for the new feature        | type+cat (task, none→work) |
 * | 5 | Get some fruit and veggies from the market     | type (task, not list_item) |
 * | 6 | Morning Dhikr routine                          | type (task, not routine) |
 * | 7 | Interview prep: practice behavioral questions  | cat (none→work) |
 * | 8 | Need to renew my passport                      | cat (none→errands) |
 * | 9 | Sprint planning next Monday at 10am            | cat (none→work) |
 * |10 | Finish reading Deep Work by end of week        | cat (work→personal) |
 * |11 | Set up my investment portfolio tracker         | type (task, not project) |
 * |12 | Video call with the team at 2pm on Saturday    | cat (none→work) |
 * |13 | Buy protein powder                             | PASS |
 * |14 | Doctor's appointment on Thursday               | PASS |
 */

import type { FixtureLine } from "@/tests/fixtures/sample-input";

export const HARD_FIXTURE_LINES: FixtureLine[] = [
  // ── Lines where rules gets the type wrong ───────────────────────────────

  {
    input: "Meditate every morning for 10 mins",
    expectedType: "routine",
    hasDuration: true,
    note: "Rules requires 'daily'/'every day'/'each morning'; 'every morning' falls through to task with duration",
  },
  {
    input: "Team retrospective every Friday at 3pm",
    expectedType: "routine",
    hasTime: true,
    note: "Rules has no 'every <weekday>' pattern; 'Friday' + '3pm' fires the event rule instead",
  },
  {
    input: "Research, compare and book flights to London",
    expectedType: "project",
    note: "Multi-step goal → project; rules produces a plain task",
  },
  {
    input: "Build a launch plan for the new feature",
    expectedType: "project",
    expectedCategory: "work",
    note: "Multi-step planning → project; no work keywords in text → category stays undefined",
  },
  {
    input: "Get some fruit and veggies from the market",
    expectedType: "list_item",
    expectedCategory: "shopping",
    listName: "Shopping",
    note: "get/buy pattern requires 'from the shop/store'; 'from the market' doesn't match → plain task",
  },
  {
    input: "Morning Dhikr routine",
    expectedType: "routine",
    expectedCategory: "religious",
    note: "'Dhikr' gives religious category, but 'routine' in text is not a trigger keyword → task",
  },

  // ── Lines where rules gets the category wrong ────────────────────────────

  {
    input: "Interview prep: practice behavioral questions",
    expectedType: "task",
    expectedCategory: "work",
    note: "type=task ✓; 'interview' not in work keywords → category undefined",
  },
  {
    input: "Need to renew my passport",
    expectedType: "task",
    expectedCategory: "errands",
    note: "type=task ✓; 'passport'/'renew' not in errands keywords → category undefined",
  },
  {
    input: "Sprint planning next Monday at 10am",
    expectedType: "event",
    hasDate: true,
    hasTime: true,
    expectedCategory: "work",
    note: "type=event ✓, date ✓, time ✓; 'sprint'/'planning' not in work keywords → category undefined",
  },
  {
    input: "Finish reading Deep Work by end of week",
    expectedType: "task",
    expectedCategory: "personal",
    note: "'work' in the book title fires the work keyword → category=work, expected personal",
  },
  {
    input: "Set up my investment portfolio tracker",
    expectedType: "project",
    expectedCategory: "finance",
    note: "finance category ✓ via invest/portfolio keywords; type=task instead of project",
  },
  {
    input: "Video call with the team at 2pm on Saturday",
    expectedType: "event",
    hasDate: true,
    hasTime: true,
    expectedCategory: "work",
    note: "type=event ✓, date ✓, time ✓; 'video'/'call'/'team' not in work keywords → category undefined",
  },

  // ── Lines rules already handles (control lines) ──────────────────────────

  {
    input: "Buy protein powder",
    expectedType: "list_item",
    expectedCategory: "shopping",
    listName: "Shopping",
    note: "Leading 'buy' → list_item with shopping; rules handles this correctly",
  },
  {
    input: "Doctor's appointment on Thursday",
    expectedType: "task",
    hasDate: true,
    note: "Date present (Thursday) but no clock time → task with dueDate; rules handles this correctly",
  },
];

/** Combined input string for the harder fixture set. */
export const HARD_SAMPLE_INPUT = HARD_FIXTURE_LINES.map((f) => f.input).join("\n");
