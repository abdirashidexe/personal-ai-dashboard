/**
 * Ollama transport.
 *
 * createOllamaChat  — returns a ChatFn that calls /api/chat (stream: false).
 * testConnection    — calls /api/tags to check reachability and model installation.
 *
 * Uses plain fetch, so it works identically in the browser and in Node.js (eval script).
 * Network failures (TypeError) are propagated as-is so the caller can distinguish
 * them from other errors (timeouts, bad responses, etc.).
 */

export interface OllamaMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface OllamaChatRequest {
  messages: OllamaMessage[];
  format: Record<string, unknown>;
  signal?: AbortSignal;
}

/**
 * Creates a chat function bound to a specific Ollama instance and model.
 * The returned function sends a single non-streaming request and returns
 * the assistant message content as a plain string.
 *
 * Throws:
 *  - TypeError    if the network request fails (Ollama not running / CORS blocked)
 *  - DOMException if the signal is aborted (timeout or user cancel)
 *  - Error        for non-2xx HTTP responses or missing response content
 */
export function createOllamaChat(baseUrl: string, model: string) {
  return async function ollamaChat(req: OllamaChatRequest): Promise<string> {
    const resp = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: req.signal,
      body: JSON.stringify({
        model,
        messages: req.messages,
        format: req.format,
        stream: false,
        think: false,
        keep_alive: "10m",
        options: { temperature: 0, num_ctx: 8192 },
      }),
    });

    if (!resp.ok) {
      throw new Error(`Ollama returned ${resp.status} ${resp.statusText}`);
    }

    const data = (await resp.json()) as {
      message?: { content?: string };
    };

    if (!data.message?.content) {
      throw new Error("Ollama response had no message content");
    }

    return data.message.content;
  };
}

// ---- Connection test ----

export type ConnectionState = "connected" | "unreachable" | "model-missing";

export interface ConnectionTestResult {
  state: ConnectionState;
  /** All installed model names returned by /api/tags. */
  models: string[];
}

/**
 * Tests whether Ollama is reachable at `baseUrl` and whether `model` is installed.
 * Uses a 3-second timeout. Never throws — returns { state: "unreachable" } on any error.
 */
export async function testConnection(
  baseUrl: string,
  model: string
): Promise<ConnectionTestResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3000);

  try {
    const resp = await fetch(`${baseUrl}/api/tags`, { signal: ctrl.signal });
    clearTimeout(timer);

    if (!resp.ok) return { state: "unreachable", models: [] };

    const data = (await resp.json()) as {
      models?: Array<{ name: string }>;
    };
    const models = (data.models ?? []).map((m) => m.name);

    if (model && !models.includes(model)) {
      return { state: "model-missing", models };
    }

    return { state: "connected", models };
  } catch {
    clearTimeout(timer);
    return { state: "unreachable", models: [] };
  }
}
