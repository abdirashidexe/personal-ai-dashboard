/**
 * Determines whether the organiser will use AI or basic rules, based on
 * current settings. Pure function — no side-effects.
 *
 * Returns:
 *   { kind: "ai", model }              — AI path will be used
 *   { kind: "basic", reason: ... }     — rules-based path will be used
 */

import type { Settings } from "@/lib/schemas";
import { validateBaseUrl } from "@/lib/ai/baseUrl";

export type OrganiserMode =
  | { kind: "ai"; model: string }
  | { kind: "basic"; reason: "off" | "noModel" | "badUrl" };

export function organiserMode(settings: Settings): OrganiserMode {
  if (!settings.aiEnabled) {
    return { kind: "basic", reason: "off" };
  }
  if (!settings.ollamaModel) {
    return { kind: "basic", reason: "noModel" };
  }
  if (!validateBaseUrl(settings.ollamaBaseUrl ?? "").ok) {
    return { kind: "basic", reason: "badUrl" };
  }
  return { kind: "ai", model: settings.ollamaModel };
}
