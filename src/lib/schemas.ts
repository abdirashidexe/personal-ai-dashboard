import { z } from "zod";

// ---- enums ----
export const CategorySchema = z.enum([
  "home",
  "shopping",
  "errands",
  "study",
  "religious",
  "personal",
  "work",
  "finance",
  "other",
]);
export type Category = z.infer<typeof CategorySchema>;

export const ItemTypeSchema = z.enum([
  "task",
  "event",
  "routine",
  "project",
  "list_item",
]);
export type ItemType = z.infer<typeof ItemTypeSchema>;

export const ConditionStatusSchema = z.enum([
  "unresolved",
  "active",
  "dismissed",
]);
export type ConditionStatus = z.infer<typeof ConditionStatusSchema>;

// ---- embedded objects ----
export const ConditionSchema = z.object({
  text: z.string(),
  status: ConditionStatusSchema,
});
export type Condition = z.infer<typeof ConditionSchema>;

export const DependencySchema = z.object({
  text: z.string(),
  itemId: z.string().optional(),
});
export type Dependency = z.infer<typeof DependencySchema>;

// ---- Item (single table, all fields optional except discriminants) ----
export const ItemSchema = z.object({
  id: z.string(),
  type: ItemTypeSchema,
  title: z.string(),
  status: z.enum(["open", "in_progress", "done"]),
  category: CategorySchema.optional(),
  captureId: z.string().optional(),
  sourceText: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  /** ISO timestamp set when status is moved to "done". Cleared when re-opened. */
  completedAt: z.string().optional(),
  datePhrase: z.string().optional(),
  priority: z.enum(["high", "normal"]).optional(),

  // task
  dueDate: z.string().optional(),   // YYYY-MM-DD
  durationMin: z.number().optional(),
  condition: ConditionSchema.optional(),
  dependency: DependencySchema.optional(),

  // event
  date: z.string().optional(),      // YYYY-MM-DD
  startTime: z.string().optional(), // HH:mm
  endTime: z.string().nullable().optional(),

  // routine
  recurrence: z.literal("daily").optional(),
  time: z.string().optional(),      // HH:mm

  // list_item
  listName: z.string().optional(),
});
export type Item = z.infer<typeof ItemSchema>;

// ---- RawCapture ----
export const RawCaptureSchema = z.object({
  id: z.string(),
  text: z.string(),
  createdAt: z.string(),
  linesIn: z.number(),
  itemsOut: z.number(),
  /** ISO timestamp set once all drafts from this capture have been reviewed. */
  sortedAt: z.string().optional(),
});
export type RawCapture = z.infer<typeof RawCaptureSchema>;

// ---- RoutineCompletion ----
export const RoutineCompletionSchema = z.object({
  id: z.string(),
  itemId: z.string(),
  date: z.string(), // YYYY-MM-DD
});
export type RoutineCompletion = z.infer<typeof RoutineCompletionSchema>;

// ---- Settings ----
// IMPORTANT: keep as z.object (not .strict()) so that old exports and old
// IndexedDB rows that carry removed fields are silently stripped rather than
// rejected.
export const SettingsSchema = z.object({
  id: z.literal("app"),
  dayStart: z.string(), // HH:mm
  dayEnd: z.string(),   // HH:mm
  defaultTaskDurationMin: z.number(),
  use12h: z.boolean(),
  // Display name shown in greetings (optional so old exports still import)
  userName: z.string().optional(),
  // Site icon shown in the nav logo (optional so old exports still import)
  siteIcon: z.string().optional(),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  id: "app",
  dayStart: "07:00",
  dayEnd: "22:00",
  defaultTaskDurationMin: 30,
  use12h: true,
  userName: "",
  siteIcon: "Compass",
};

/**
 * Parse and strip a raw settings object (from IndexedDB or an imported bundle).
 * Unknown keys (legacy removed fields) are silently dropped by Zod's default
 * strip mode. Missing required fields fall back to DEFAULT_SETTINGS.
 *
 * Do NOT make SettingsSchema .strict() — that would break old exports.
 */
export function parseSettings(raw: unknown): Settings {
  return SettingsSchema.parse({ ...DEFAULT_SETTINGS, ...(raw as object ?? {}) });
}

// ---- DraftItem (held in sessionStorage before acceptance) ----
export const DraftItemSchema = z.object({
  id: z.string(),
  type: ItemTypeSchema,
  title: z.string(),
  category: CategorySchema.optional(),
  sourceText: z.string(),
  captureId: z.string().optional(),
  datePhrase: z.string().optional(),
  priority: z.enum(["high", "normal"]).optional(),

  // task
  dueDate: z.string().optional(),
  durationMin: z.number().optional(),
  condition: ConditionSchema.optional(),
  dependency: DependencySchema.optional(),

  // event
  date: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().nullable().optional(),

  // routine
  recurrence: z.literal("daily").optional(),
  time: z.string().optional(),

  // list_item
  listName: z.string().optional(),
});
export type DraftItem = z.infer<typeof DraftItemSchema>;

// ---- ReviewSuggestion ----
/**
 * Pre-filled suggestion attached to a needs-review entry.
 * Currently only produced for "time without date" cases (clock time → event today).
 */
export const ReviewSuggestionSchema = z.object({
  /** The item type the suggestion proposes (always "event" for now). */
  type: z.literal("event"),
  /** Today's date (YYYY-MM-DD). Marked uncertain so the user can change it. */
  date: z.string(),
  /** Extracted start time (HH:mm). */
  startTime: z.string(),
  /** Always true — the date is assumed, the user must confirm. */
  uncertain: z.literal(true),
});
export type ReviewSuggestion = z.infer<typeof ReviewSuggestionSchema>;

// ---- NeedsReview ----
export const NeedsReviewSchema = z.object({
  sourceText: z.string(),
  reason: z.string(),
  /** Optional pre-filled suggestion for one-tap acceptance. */
  suggestion: ReviewSuggestionSchema.optional(),
});
export type NeedsReview = z.infer<typeof NeedsReviewSchema>;

// ---- OrganiseResult ----
export const OrganiseResultSchema = z.object({
  drafts: z.array(DraftItemSchema),
  needsReview: z.array(NeedsReviewSchema),
  linesIn: z.number(),
  itemsOut: z.number(),
  captureId: z.string(),
});
export type OrganiseResult = z.infer<typeof OrganiseResultSchema>;

// ---- FocusSession ----
export const FocusSessionSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(["running", "paused", "finished"]),
  startedAt: z.string(),            // ISO timestamp of first start
  runningSince: z.string().nullable(), // ISO when currently running; null when paused/finished
  accumulatedMs: z.number(),        // milliseconds banked from previous running stretches
  finishedAt: z.string().optional(),
  durationMs: z.number().optional(), // frozen on finish
});
export type FocusSession = z.infer<typeof FocusSessionSchema>;

// ---- Job ----
export const JobStatusSchema = z.enum([
  "awaiting",
  "interviewing",
  "offer",
  "accepted",
  "rejected",
]);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  awaiting: "Awaiting response",
  interviewing: "Interviewing",
  offer: "Offer received",
  accepted: "Accepted",
  rejected: "Rejected",
};

export const JobSchema = z.object({
  id: z.string(),
  notes: z.string(),
  status: JobStatusSchema,
  appliedDate: z.string().optional(), // YYYY-MM-DD
  link: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Job = z.infer<typeof JobSchema>;

// ---- Reminder ----
export const ReminderSchema = z.object({
  id: z.string(),
  text: z.string(),
  createdAt: z.string(),
});
export type Reminder = z.infer<typeof ReminderSchema>;

// ---- Meal ----
export const MealTimeSchema = z.enum(["breakfast", "lunch", "dinner", "snack"]);
export type MealTime = z.infer<typeof MealTimeSchema>;

export const MEAL_TIME_LABELS: Record<MealTime, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
};

export const MealSchema = z.object({
  id: z.string(),
  name: z.string(),
  notes: z.string().optional(),
  times: z.array(MealTimeSchema).min(1),
  createdAt: z.string(),
});
export type Meal = z.infer<typeof MealSchema>;

// ---- Resource ----
export const ResourceSchema = z.object({
  id: z.string(),
  title: z.string(),
  link: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Resource = z.infer<typeof ResourceSchema>;

// ---- ExportBundle ----
export const ExportBundleSchema = z.object({
  exportedAt: z.string(),
  version: z.literal(1),
  items: z.array(ItemSchema),
  rawCaptures: z.array(RawCaptureSchema),
  routineCompletions: z.array(RoutineCompletionSchema),
  settings: SettingsSchema.optional(),
  focusSessions: z.array(FocusSessionSchema).default([]),
  jobs: z.array(JobSchema).default([]),
  reminders: z.array(ReminderSchema).default([]),
  meals: z.array(MealSchema).default([]),
  resources: z.array(ResourceSchema).default([]),
});
export type ExportBundle = z.infer<typeof ExportBundleSchema>;
