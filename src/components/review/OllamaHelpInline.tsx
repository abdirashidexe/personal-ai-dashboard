"use client";

/**
 * Inline help panel shown on the review page when a network error
 * (transport dead) is detected during AI organisation.
 */
export function OllamaHelpInline() {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://your-site.example.com";

  return (
    <div className="mb-6 rounded-2xl border-2 border-outline bg-sunk p-4 text-sm">
      <p className="mb-2 font-semibold text-ink">
        Could not reach Ollama — falling back to basic organisation
      </p>
      <ol className="list-decimal space-y-2 pl-4 text-muted">
        <li>Make sure Ollama is running (launch the app or run <code className="rounded bg-line px-1 font-mono text-xs">ollama serve</code>).</li>
        <li>
          Set <code className="rounded bg-line px-1 font-mono text-xs">OLLAMA_ORIGINS</code> to{" "}
          <code className="select-all rounded bg-card px-1 font-mono text-xs text-ink">{origin}</code>,
          then fully restart Ollama from the system tray.
        </li>
        <li>Accept any browser prompt asking for access to local network resources.</li>
      </ol>
      <p className="mt-2 text-xs text-muted">
        You can also check your connection in <strong>Settings → Local AI → Test connection</strong>.
      </p>
    </div>
  );
}
