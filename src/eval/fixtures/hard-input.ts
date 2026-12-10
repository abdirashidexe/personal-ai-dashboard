/**
 * HARDER EVAL FIXTURE — tests AI reasoning beyond simple keyword matching.
 *
 * These lines were chosen so the rules-only engine fails on at least one check
 * per line, making "AI > rules" a meaningful assertion.
 *
 * Rules-baseline expected score: 0 / 14  (see per-line comments)
 * AI + guards target score     : ≥ 10 / 14
 *
 * ⚠ USER NOTE
 * -----------
 * The expected results below were written by the assistant.  Please review this
 * table and correct any expectations that disagree with your intent before
 * running the eval.  The user's own real dump lines can be appended here as
 * additional FixtureLine entries in exactly the same format.
 *
 * | # | Input                                           | Rules fails on       |
 * |---|------------------------------------------------|----------------------|
 * | 1 | Meditate every morning for 10 mins             | type (task→routine)  |
 * | 2 | Team retrospective every Friday at 3pm         | type (event→routine) |
 * | 3 | Research, compare and book flights to London   | type (task→project)  |
 * | 4 | Build a launch plan for the new feature        | type (task→project)  |
 * | 5 | Get some fruit and veggies from the market     | type (task→list_item)|
 * | 6 | Morning Dhikr routine                          | type+cat (task,undef)|
 * | 7 | Interview prep: practice behavioral questions  | cat (undef→work)     |
 * | 8 | Need to renew my passport                      | cat (undef→errands)  |
 * | 9 | Sprint planning next Monday at 10am            | cat (undef→work)     |
 * |10 | Finish reading Deep Work by end of week        | cat (work→personal)  |
 * |11 | Set up my investment portfolio tracker         | type+cat             |
 * |12 | Video call with the team at 2pm on Saturday    | cat (undef→work)     |
 * |13 | Buy protein powder                             | PASS (rules handles) |
 * |14 | Doctor's appointment on Thursday               | PASS (rules handles) |
 */

import type { FixtureLine } from "@/tests/fixtures/sample-input";

export const HARD_FIXTURE_LINES: FixtureLine[] = [
  // ── Lines where rules gets the type wrong ───────────────────────────────

  {
    input: "Meditate every morning for 10 mins",
    expectedType: "routine",
    hasDuration: true,
    note: "'every morning' → routine (rules only matches 'every day'/'daily'/'each morning'); '10 mins' → durationMin=10",
  },
  {
    input: "Team retrospective every Friday at 3pm",
    expectedType: "routine",
    hasTime: true,
    note: "'every Friday' → routine; rules wrongly fires event (time + resolved Friday date)",
  },
  {
    input: "Research, compare and book flights to London",
    expectedType: "project",
    note: "Multi-step goal → project; rules gives task",
  },
  {
    input: "Build a launch plan for the new feature",
    expectedType: "project",
    expectedCategory: "work",
    note: "Multi-step planning → project; work category from context; rules gives task with no category",
  },
  {
    input: "Get some fruit and veggies from the market",
    expectedType: "list_item",
    expectedCategory: "shopping",
    listName: "Shopping",
    note: "Shopping intent without leading 'buy'; guards catch 'get X from the market'; rules gives task",
  },
  {
    input: "Morning Dhikr routine",
    expectedType: "routine",
    expectedCategory: "religious",
    note: "Dhikr = Islamic remembrance; 'routine' in text; rules gives task with undefined category",
  },

  // ── Lines where rules gets the category wrong ────────────────────────────

  {
    input: "Interview prep: practice behavioral questions",
    expectedType: "task",
    expectedCategory: "work",
    note: "'interview' → work; rules: task ✓ but no keyword match → category undefined",
  },
  {
    input: "Need to renew my passport",
    expectedType: "task",
    expectedCategory: "errands",
    note: "'passport'/'renew' → errands; rules: task ✓ but no keyword match → category undefined",
  },
  {
    input: "Sprint planning next Monday at 10am",
    expectedType: "event",
    hasDate: true,
    hasTime: true,
    expectedCategory: "work",
    note: "Event: 'next Monday' + '10am'; rules: event ✓ date ✓ time ✓ but 'sprint'/'planning' not in work keywords → category undefined",
  },
  {
    input: "Finish reading Deep Work by end of week",
    expectedType: "task",
    expectedCategory: "personal",
    note: "Reading = personal; rules wrongly infers category 'work' because 'work' appears in the book title",
  },
  {
    input: "Set up my investment portfolio tracker",
    expectedType: "project",
    expectedCategory: "finance",
    note: "Multi-step setup → project; finance from 'investment'/'portfolio'; rules: task with undefined category",
  },
  {
    input: "Video call with the team at 2pm on Saturday",
    expectedType: "event",
    hasDate: true,
    hasTime: true,
    expectedCategory: "work",
    note: "Event: 'Saturday' + '2pm'; work from team call context; rules: event ✓ date ✓ time ✓ but 'team'/'call' not in work keywords → category undefined",
  },

  // ── Lines rules already handles (control lines) ──────────────────────────

  {
    input: "Buy protein powder",
    expectedType: "list_item",
    expectedCategory: "shopping",
    listName: "Shopping",
    note: "Leading 'buy' → list_item; rules handles this correctly",
  },
  {
    input: "Doctor's appointment on Thursday",
    expectedType: "task",
    hasDate: true,
    note: "Date present (Thursday) but no clock time → task; rules handles this correctly (no event without time)",
  },
];

/** Combined input string for the harder fixture set. */
export const HARD_SAMPLE_INPUT = HARD_FIXTURE_LINES.map((f) => f.input).join("\n");
