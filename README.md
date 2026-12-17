# Organiser

A private, local-first personal organiser. Dump messy thoughts into a capture box; the app splits and classifies them into structured items; review, accept, or discard each one; then act on what matters from a calm Today view.

**Data never leaves your browser.** Everything is stored in IndexedDB (via Dexie) in the browser you use. No accounts, no cloud, no syncing.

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
| `npm run eval:ai` | Run the AI organiser against the sample fixture using your real Ollama model |

---

## How it works

### Capture
On the **Today** page, type (or paste) anything into the capture box. Two actions are available:

- **Drop in Inbox** — saves the raw dump to the Inbox immediately. Nothing is sorted yet. The box clears and you're done.
- **Organise now** — sorts the dump straight away and takes you to the Review page.

Each line or sentence is classified by a rules-based engine (or optional AI) into one of:

- **Task** — a one-off to-do, with optional due date, duration, condition, and dependency
- **Event** — fixed date + start time (e.g. "Doctor tonight at 8 PM")
- **Routine** — daily recurring item (e.g. "Pray Fajr daily at 5:30am")
- **Project** — a larger goal
- **List item** — shopping/list entry (e.g. "Buy milk")

Items with an ambiguous time (time present but no date word) go to **Needs Review** so nothing is silently dropped. The rule engine enforces `lines in === items out`.

A mode chip below the capture box always shows whether the organiser will use **Local AI** or **basic rules**, and links to Settings.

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

- **Unsorted dumps** — raw captures you dropped in without sorting. Each has a **Sort** button (with the mode chip) that takes you to the Review page and routes back to Inbox when done.
- **Later** — open tasks with no due date and no condition.
- **Waiting on a condition** — tasks blocked by an "if …" clause, with Activate and Dismiss.
- **History** — sorted captures, collapsed by default, showing date and original text.

### Focus
A site-wide stopwatch for timed focus sessions. The sticky header shows the active session on every page — start it by clicking **Focus**, type a title (defaults to "Focus session"), and press **Start**. From the header you can pause, resume, finish (saves to history), or cancel (discards) at any time. The browser tab title shows the running elapsed time so you can monitor it from other tabs.

The **/focus** page shows all finished sessions with a large bold total. Filter by All time, Year, Month, Week (starting Sunday), or Day, and step through periods with the previous/next arrows. Sessions are grouped by day with a per-day subtotal. Each row shows the title, start–end times, and duration; hover to rename or delete a session.

### Settings
Day start/end times, default task duration, 12/24h clock, JSON export, JSON import, and a **Clear all data** action (requires typing `DELETE`).

The **Local AI** card lets you enable optional Ollama-powered organisation (see below).

### Local AI organisation (optional)

When enabled, the capture text is sent to a **locally running Ollama instance** for organisation. Nothing leaves your computer. When AI is off or unavailable, the app falls back to the built-in rules-based organiser (labelled "Basic organisation (no AI)").

#### Install and configure Ollama on Windows

1. Download and install Ollama from [ollama.com](https://ollama.com).
2. Pull a model (Llama 3.2 is a good default for a CPU-only machine):
   ```cmd
   ollama pull llama3.2
   ```
3. List installed models at any time:
   ```cmd
   ollama list
   ```

#### Allow this site to call Ollama (CORS)

Browsers block cross-origin requests by default. You need to tell Ollama which sites may call it.

**For the GitHub Pages build** (`https://<your-username>.github.io`):

```cmd
setx OLLAMA_ORIGINS "https://<your-username>.github.io"
```

Then **fully quit Ollama from the system tray** (right-click → Quit) and start it again. `setx` only takes effect in new processes.

**For local development** (`http://localhost:3000`):

```cmd
setx OLLAMA_ORIGINS "http://localhost:3000"
```

> **Note:** To allow both at the same time, separate origins with a comma:
> ```cmd
> setx OLLAMA_ORIGINS "http://localhost:3000,https://<your-username>.github.io"
> ```

> **Never set `OLLAMA_ORIGINS=*`** on a machine you share or that runs a browser
> you don't fully control — it lets any website access your local models.

#### Using AI organisation

1. Open **Settings → Local AI**.
2. Toggle the switch on.
3. Set the **Ollama base URL** (default `http://127.0.0.1:11434` is correct for a local install).
4. Click **Test connection**. If Ollama is running and CORS is set, it shows "Connected" and lists your installed models.
5. Select or type your model name.
6. Go back to Today and capture some text — it will now use the AI organiser.

If the connection test fails, the help panel in Settings explains the steps to fix it.

#### First capture may be slow

The first time you organise after Ollama starts, it loads the model weights into RAM. You will see "Warming up the local model…" on the review page. Subsequent captures reuse the loaded model (kept warm for 10 minutes).

#### GitHub Pages vs local: data is per-browser-origin

The app stores data in your browser's IndexedDB. The GitHub Pages deployment (`https://<user>.github.io/personal-ai-dashboard/`) and a local dev server (`http://localhost:3000`) are **separate browser origins with separate storage**. Items you create in one are not visible in the other. Use **Settings → Export JSON** to move data between them.

#### Eval script

To test how well the AI organiser performs on the built-in sample fixture, run:

```bash
cp .env.example .env.local
# Edit .env.local and set OLLAMA_MODEL=<your model>
npm run eval:ai
```

The script prints PASS/FAIL per input line, the origin (AI or basic) of each batch, and total elapsed time. It does not affect your stored data.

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
