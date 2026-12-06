/**
 * TEST FIXTURE ONLY — never used as seeded data.
 *
 * A representative mix of inputs for the organiser.
 * Each entry documents the expected behaviour.
 */

export interface FixtureLine {
  input: string;
  /**
   * What the rule engine should produce.
   * Fields NOT listed here must NOT appear on the draft
   * (e.g. if no expectedDate, the draft must have no dueDate/date).
   */
  expectedType: "task" | "event" | "routine" | "project" | "list_item" | "review";
  expectedCategory?: string;
  hasDate?: boolean;        // draft has a resolved date
  hasTime?: boolean;        // draft has an extracted time
  hasDuration?: boolean;    // draft has a durationMin
  hasCondition?: boolean;   // draft has a condition
  hasDependency?: boolean;  // draft has a dependency
  listName?: string;
  note: string;
}

export const FIXTURE_LINES: FixtureLine[] = [
  // ---- Routines ----
  {
    input: "Pray Fajr daily at 5:30am",
    expectedType: "routine",
    expectedCategory: "religious",
    hasTime: true,
    note: "Daily keyword → routine; time extracted; religious category",
  },
  {
    input: "Go for a walk every day",
    expectedType: "routine",
    note: "every day → routine; no time, no date",
  },
  {
    input: "Read Quran each morning",
    expectedType: "routine",
    expectedCategory: "religious",
    note: "each morning → routine",
  },

  // ---- Shopping / list_item ----
  {
    input: "Buy milk",
    expectedType: "list_item",
    expectedCategory: "shopping",
    listName: "Shopping",
    note: "'buy X' → list_item, shopping category",
  },
  {
    input: "Buy bread and eggs",
    expectedType: "list_item",
    expectedCategory: "shopping",
    listName: "Shopping",
    note: "'buy X' → list_item",
  },

  // ---- Conditional ----
  {
    input: "Go to the gym only if it's open",
    expectedType: "task",
    expectedCategory: "personal",
    hasCondition: true,
    note: "'only if' → conditional task; personal category",
  },
  {
    input: "Call the doctor if I feel worse",
    expectedType: "task",
    hasCondition: true,
    note: "'if' at end → conditional task",
  },

  // ---- Dependency ----
  {
    input: "Start studying after class",
    expectedType: "task",
    expectedCategory: "study",
    hasDependency: true,
    note: "'after X' → dependency stored; study category",
  },
  {
    input: "Hang the laundry after the dishes",
    expectedType: "task",
    expectedCategory: "home",
    hasDependency: true,
    note: "'after X' → dependency; home category from 'laundry' and 'dishes'",
  },

  // ---- Events (time + resolved date) ----
  {
    input: "Doctor's appointment tonight at 8 PM",
    expectedType: "event",
    hasDate: true,
    hasTime: true,
    note: "tonight + explicit time → event with resolved date and startTime",
  },
  {
    input: "Team call today at 14:00",
    expectedType: "event",
    hasDate: true,
    hasTime: true,
    note: "today + 24h time → event",
  },
  {
    input: "Dinner on Monday at 7pm",
    expectedType: "event",
    hasDate: true,
    hasTime: true,
    note: "Monday + time → event; date resolves to next Monday",
  },

  // ---- Time without date → needs review ----
  {
    input: "Call John at 3pm",
    expectedType: "review",
    note: "Time present but no date word → needs review",
  },

  // ---- Duration ----
  {
    input: "Submit essay on Monday for 2 hours",
    expectedType: "task",
    expectedCategory: "study",
    hasDate: true,
    hasDuration: true,
    note: "Duration 'for 2 hours' → durationMin=120; Monday → date",
  },
  {
    input: "Work on report for 30 mins",
    expectedType: "task",
    expectedCategory: "work",
    hasDuration: true,
    note: "'for 30 mins' → durationMin=30; no date trigger so no date",
  },

  // ---- Plain tasks ----
  {
    input: "Reply to emails",
    expectedType: "task",
    expectedCategory: "work",
    note: "Plain task; work category from 'email'",
  },
  {
    input: "Prepare for the exam",
    expectedType: "task",
    expectedCategory: "study",
    note: "Plain task; study category from 'exam'",
  },
  {
    input: "Pay the rent",
    expectedType: "task",
    expectedCategory: "finance",
    note: "Plain task; finance category from 'rent'",
  },

  // ---- Garbled / too short → needs review ----
  {
    input: "?",
    expectedType: "review",
    note: "Single special char (< 2 letters) → needs review",
  },
];

/** The combined multi-line string for integration tests */
export const SAMPLE_INPUT = FIXTURE_LINES.map((f) => f.input).join("\n");
