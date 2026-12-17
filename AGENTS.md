## No network calls

This app makes no outbound network calls of its own. The Content Security
Policy (`connect-src 'self'`) enforces this in the browser.

**Agents must not:**
- Add any `fetch`, `XMLHttpRequest`, or WebSocket calls to external hosts.
- Widen `connect-src` in `src/app/layout.tsx` to include external origins.
- Add any LLM or external-API integration (local or remote).

The only permitted network activity is loading the app assets themselves
(`'self'`). The optional Google Calendar panel is a sandboxed iframe embed —
it does not receive any data from this application.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
