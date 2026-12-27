# Organiser

A private, local-first personal organiser. One to-do list ranked by date, plus today's events and daily routines, all on a calm Today page.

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

### Today
Everything lives on the **Today** page, top to bottom:

- **To do** — every open task, soonest first. Add a task with a title, an optional due date (date picker), and an optional tag (Home, Shopping, Errands, Study, Religious, Personal, Work, Finance, Other). Tasks are grouped as **Overdue**, **Today**, **Tomorrow**, **This week** (through Saturday), **Next week**, **Later**, and **Someday** (no due date), so once today's tasks are done, tomorrow's are at the top.
- **Waiting on a condition** — a collapsed group at the bottom of the To do card for tasks blocked by an "if …" clause. **Activate** or **Dismiss** moves the task into the list.
- **In progress** and **Done today** — drag a task between the board's sections, or change it from the task's status menu.
- **Today's events** — sorted by start time. **+ Add** takes a name, a date, and optional start and end times; an event on another date appears here on that day.
- **Routines today** — daily routines with a **Done** button. **+ Add** creates a daily routine with an optional time.
- **Calendar** — a collapsible Google Calendar embed at the very bottom.

Every task, event, and routine can be edited or deleted from its row.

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
