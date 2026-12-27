# Future Features

Ideas and removed features worth revisiting later.

---

## Smart "Do next" suggestion

**What it was**

A "Do next" card appeared at the top of the Today page, automatically picking the single most important open task to work on right now. Each task was scored on five dimensions in order:

1. **Fits before the next event** — if a task's `durationMin` fit in the gap before the next upcoming event today, it was promoted.
2. **Due today** — tasks with `dueDate === today` ranked ahead of undated or future-dated ones.
3. **High priority** — `priority: "high"` items ranked ahead of normal-priority ones.
4. **Shorter duration** — shorter tasks were surfaced first (tiebreak).
5. **createdAt** — oldest task wins (tiebreak).

Unresolved conditional tasks were excluded entirely.

**Reason labels** shown beneath the task title:
- `"Due today"` / `"Due today · 30 min"`
- `"Overdue"` / `"Overdue · 20 min"`
- `"High priority"`
- `"Quick win · 10 min"` (undated task ≤ 15 min, no stronger label)
- `"Next on your list"` (fallback)

**Actions on the card**
- **Start focus** — opened a timed focus session for the item (disabled when a session was already running).
- **Done** — marked the task complete and advanced to the next suggestion.
- **Skip** — hid this item from the suggestion for the rest of the day (stored in `localStorage` under `skipped-suggestions:<YYYY-MM-DD>`, automatically cleared the next day).

**Why it was removed**

The card was replaced by a more visible To do / In progress board on the Today page, which lets you see all actionable tasks at once and drag them between states. The smart single-item suggestion felt redundant once every task was visible directly.

**How to bring it back**

The ranking logic lived in `src/lib/today/index.ts` (`suggestNextAction`, `suggestionReason`). Tests were in `src/tests/today.test.ts`. The card UI was in `src/app/page.tsx`. The skip-state hook was `useSkippedSuggestions`. All of these were removed cleanly — restore them if the single-focus card becomes useful again (e.g. for a "focus mode" view that hides the board).

---

## Brain dump, organiser, Review, and Inbox

**What it was**

The Today page had a "What's on your mind?" box for free-form text. A rules-based organiser split each dump into lines and classified every line as a task, event, routine, project, or list item, reading dates and times from phrases like "tomorrow" or "Monday at 3pm". Lines it couldn't place went to **Needs review**, sometimes with a one-tap suggestion (e.g. "call dentist at 3pm" → "event today at 3:00 PM"). The **Review** page let you edit, accept, or discard each item before it was saved. **Drop in Inbox** saved a dump unsorted, and the **Inbox** page held unsorted dumps, undated tasks ("Later"), tasks waiting on a condition, and a history of sorted dumps.

**Why it was removed**

Today became a single to-do list ranked by date, where tasks are added with a title, a date picker, and an optional tag. With dates picked by hand there was nothing left to parse, and everything the Inbox held now lives on Today: undated tasks under "Someday" and conditional tasks under "Waiting on a condition".

**How to bring it back**

Restore from commit `0f32cdc`. The organiser was `src/lib/organise/` (`split`, `rules`, `dates`, `start`, `index`), tested by `src/tests/` (`split`, `rules`, `dates`, `organiser-fixtures`, and `fixtures/`). The UI was `src/components/CaptureBox.tsx`, `src/components/review/` (`DraftCard`, `NeedsReviewCard`), `src/app/review/page.tsx`, and `src/app/inbox/page.tsx`, with capture storage in `src/db/repositories/captures.ts`. The `rawCaptures` table and the `captureId`, `sourceText`, and `listName` item fields were kept, so old dumps are still stored and backups still include them.

---

## Priorities

**What it was**

A **Priorities** section above To do on the Today page listed overdue tasks and tasks with `priority: "high"`.

**Why it was removed**

The date-ranked To do list replaced it: overdue tasks are the first group. Nothing in the app ever set `priority: "high"`, so in practice the section only ever showed overdue tasks.

**How to bring it back**

The `priority` field is still on the item schema, so older items and backups keep their value, but nothing sets or reads it. The old grouping was `bucketTodayTasks` in `src/lib/today/index.ts` at commit `0f32cdc`. A priority picker in `ItemEditor` would be needed for it to be useful.
