# Organiser

A private, local-first personal organiser. Dump messy thoughts into a capture box; the app splits and classifies them into structured items; review, accept, or discard each one; then act on what matters from a calm Today view.

**Data never leaves your browser.** Everything is stored in IndexedDB (via Dexie) in the browser you use. No accounts, no cloud, no syncing.

---

## Run

```bash
npm install
npm run dev
# Open http://localhost:3000
```

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Production build |
| `npm test` | Run Vitest unit tests |
| `npm run typecheck` | TypeScript type check without emitting |
| `npm run lint` | ESLint |

---

## How it works

### Capture
On the **Today** page, type (or paste) anything into the capture box and press **Organise my thoughts**. The raw text is saved to the database immediately, then each line or sentence is classified by a rules-based engine into one of:

- **Task** — a one-off to-do, with optional due date, duration, condition, and dependency
- **Event** — fixed date + start time (e.g. "Doctor tonight at 8 PM")
- **Routine** — daily recurring item (e.g. "Pray Fajr daily at 5:30am")
- **Project** — a larger goal
- **List item** — shopping/list entry (e.g. "Buy milk")

Items with an ambiguous time (time present but no date word) go to **Needs Review** so nothing is silently dropped. The rule engine enforces `lines in === items out`.

### Review
Every item is editable before being saved. Accept individually or **Accept all**. Only accepted items are written to the database.

### Today
- Today's events (sorted by time)
- Suggested next action (deterministic: fits before next event → due today → high priority → shorter first)
- Priority tasks (due today or high priority) with complete / postpone / edit / delete
- Daily routines with a **Done** button
- Conditional tasks (activate / dismiss / leave)
- Unscheduled tasks

### Focus
A site-wide stopwatch for timed focus sessions. The sticky header shows the active session on every page — start it by clicking **Focus**, type a title (defaults to "Focus session"), and press **Start**. From the header you can pause, resume, finish (saves to history), or cancel (discards) at any time. The browser tab title shows the running elapsed time so you can monitor it from other tabs.

The **/focus** page shows all finished sessions with a large bold total. Filter by All time, Year, Month, Week (starting Sunday), or Day, and step through periods with the previous/next arrows. Sessions are grouped by day with a per-day subtotal. Each row shows the title, start–end times, and duration; hover to rename or delete a session.

### Inbox
Raw captures with their linked items, plus undated tasks.

### Settings
Day start/end times, default task duration, 12/24h clock, JSON export, JSON import, and a **Clear all data** action (requires typing `DELETE`).

---

## Data locality

All data lives in your browser's IndexedDB. Use **Settings → Export JSON** to back up your data or move it to another browser. Import replaces all existing data.

There is no server, no login, and no telemetry.

---

## Tech stack

- [Next.js 16](https://nextjs.org) — App Router, TypeScript
- [Tailwind CSS v4](https://tailwindcss.com)
- [Dexie](https://dexie.org) — IndexedDB wrapper
- [Zod](https://zod.dev) — schema validation
- [date-fns](https://date-fns.org) — date utilities
- [nanoid](https://github.com/ai/nanoid) — IDs
- [lucide-react](https://lucide.dev) — icons
- [Vitest](https://vitest.dev) — unit tests
