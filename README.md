# Organiser

A private, local-first personal organiser. Dump messy thoughts into a capture box; the app splits and classifies them into structured items; review, accept, or discard each one; then act on what matters from a calm Today view.

**Data never leaves your browser.** Everything is stored in IndexedDB (via Dexie) in the browser you use. No accounts, no cloud, no syncing. The app makes no network calls of its own — enforced by `connect-src 'self'` in the Content Security Policy. The optional Google Calendar panel is a Google iframe embed loaded inside a sandboxed frame; no data from this app is sent to it.

---

## Run

```bash
npm install
npm run dev
# Open http://localhost:3000/personal-ai-dashboard/
```

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Production build (static export) |
| `npm test` | Run Vitest unit tests |
| `npm run typecheck` | TypeScript type check without emitting |
| `npm run lint` | ESLint |

---

## How it works

### Capture
On the **Today** page, type (or paste) anything into the capture box. Two actions are available:

- **Drop in Inbox** — saves the raw dump to the Inbox immediately. Nothing is sorted yet. The box clears and you're done.
- **Organise now** — sorts the dump straight away and takes you to the Review page.

Each line or sentence is classified by a rules-based engine into one of:

- **Task** — a one-off to-do, with optional due date, duration, condition, and dependency
- **Event** — fixed date + start time (e.g. "Doctor tonight at 8 PM")
- **Routine** — daily recurring item (e.g. "Pray Fajr daily at 5:30am")
- **Project** — a larger goal
- **List item** — shopping/list entry (e.g. "Buy milk")

Items with an ambiguous time (time present but no date word) go to **Needs Review** so nothing is silently dropped. The rule engine enforces `lines in === items out`.

### Review
Every item is editable before being saved. Accept individually or **Accept all**. Only accepted items are written to the database. Once all items are handled the dump is marked as sorted and moves to the History section in Inbox.

### Today
- Capture box with Drop in Inbox / Organise now
- Today's events (sorted by time), with a collapsible Google Calendar below
- **Do next** card — deterministic pick (fits before next event → due today → overdue → high priority → shorter first) with **Start focus**, **Done**, and **Skip** (skips persist until tomorrow)
- Priority tasks (due today, overdue, high priority) — the "Do next" item is excluded to avoid duplication
- Daily routines with a **Done** button
- Inbox summary link when unsorted dumps or later/waiting items exist

### Inbox
Everything that isn't for today lives here:

- **Unsorted dumps** — raw captures you dropped in without sorting. Each has a **Sort** button that takes you to the Review page and routes back to Inbox when done.
- **Later** — open tasks with no due date and no condition.
- **Waiting on a condition** — tasks blocked by an "if …" clause, with Activate and Dismiss.
- **History** — sorted captures, collapsed by default, showing date and original text.

### Focus
A site-wide stopwatch for timed focus sessions. The sticky header shows the active session on every page — start it by clicking **Focus**, type a title (defaults to "Focus session"), and press **Start**. From the header you can pause, resume, finish (saves to history), or cancel (discards) at any time. The browser tab title shows the running elapsed time so you can monitor it from other tabs.

The **/focus** page shows all finished sessions with a large bold total. Filter by All time, Year, Month, Week (starting Sunday), or Day, and step through periods with the previous/next arrows. Sessions are grouped by day with a per-day subtotal. Each row shows the title, start–end times, and duration; hover to rename or delete a session.

### Settings
Day start/end times, default task duration, 12/24h clock, JSON export, JSON import, and a **Clear all data** action (requires typing `DELETE`).

---

## Data locality

All data lives in your browser's IndexedDB. Use **Settings → Export JSON** to back up your data or move it to another browser. Import replaces all existing data.

There is no server, no login, and no telemetry. The app makes no outbound network calls — the `connect-src 'self'` Content Security Policy header enforces this.

**GitHub Pages vs local: data is per-browser-origin.** The GitHub Pages deployment (`https://<user>.github.io/personal-ai-dashboard/`) and a local dev server (`http://localhost:3000`) are separate browser origins with separate storage. Items you create in one are not visible in the other. Use **Settings → Export JSON** to move data between them.

---

## Tech stack

- [Next.js 16](https://nextjs.org) — App Router, TypeScript
- [Tailwind CSS v4](https://tailwindcss.com)
- [Dexie](https://dexie.org) — IndexedDB wrapper
- [Zod](https://zod.dev) — schema validation
- [date-fns](https://date-fns.org) — date utilities
- [nanoid](https://www.npmjs.com/package/nanoid) — IDs
- [lucide-react](https://lucide.dev) — icons
- [Vitest](https://vitest.dev) — unit tests
