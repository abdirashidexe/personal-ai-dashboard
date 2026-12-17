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

## ReviewSuggestion auto-fill (event pre-fill in Review)

The organiser engine could attach a `suggestion` to a `NeedsReview` entry when it detected a time phrase without a date (e.g. "call dentist at 3pm"). The Review page showed "Suggested: event today at 3:00 PM" with a one-tap accept button that created the event immediately without further editing.

This is kept in the codebase (in `NeedsReviewCard`) but could be expanded — for example, suggesting a category, a duration, or a list name rather than just an event time.
