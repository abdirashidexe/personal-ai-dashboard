/**
 * Validates that a URL is safe to use as the Ollama base URL.
 *
 * Policy: only loopback addresses (127.0.0.1, localhost, [::1]) are accepted,
 * with any port, over http or https, and with no path, credentials, query or fragment.
 *
 * This ensures the user's text never leaves their computer without an explicit,
 * informed decision — and matches the loopback-only CSP connect-src.
 */

export type BaseUrlResult =
  | { ok: true; origin: string }
  | { ok: false; reason: string };

/** Hostnames that resolve to loopback only. */
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

/**
 * Validates `input` as a loopback Ollama base URL.
 * Returns `{ ok: true, origin }` on success or `{ ok: false, reason }` on failure.
 */
export function validateBaseUrl(input: string): BaseUrlResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, reason: "URL is required." };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return {
      ok: false,
      reason: "Not a valid URL. Expected e.g. http://127.0.0.1:11434",
    };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: "Only http or https URLs are allowed." };
  }

  if (!LOOPBACK_HOSTS.has(url.hostname)) {
    return {
      ok: false,
      reason:
        `Only loopback addresses are allowed (127.0.0.1, localhost, [::1]). ` +
        `"${url.hostname}" is not a loopback address — using it would send your text off this computer.`,
    };
  }

  if (url.pathname !== "/") {
    return {
      ok: false,
      reason:
        "URL must not contain a path. Use just the origin, e.g. http://127.0.0.1:11434",
    };
  }

  if (url.username || url.password) {
    return { ok: false, reason: "URL must not contain credentials." };
  }

  if (url.search) {
    return { ok: false, reason: "URL must not contain query parameters." };
  }

  if (url.hash) {
    return { ok: false, reason: "URL must not contain a fragment (#)." };
  }

  return { ok: true, origin: url.origin };
}
