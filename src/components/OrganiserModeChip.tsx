"use client";

/**
 * Shows the current organiser mode (AI or basic rules) with a brief label.
 * Links to /settings for quick access.
 *
 * Variants:
 *   AI on & configured → "Using Local AI · <model>"        (teal)
 *   AI off             → "Using basic rules · AI is off"   (muted)
 *   AI on, no model    → "Using basic rules · no model set" (amber warning)
 *   AI on, bad URL     → "Using basic rules · Ollama URL invalid" (amber warning)
 */

import Link from "next/link";
import { Sparkles, Settings } from "lucide-react";
import { useSettings } from "@/db/hooks";
import { organiserMode } from "@/lib/organise/mode";

export function OrganiserModeChip() {
  const settings = useSettings();
  const mode = organiserMode(settings);

  if (mode.kind === "ai") {
    return (
      <Link
        href="/settings"
        className="inline-flex items-center gap-1.5 rounded-full border-2 border-teal/40 bg-teal/10 px-3 py-1 text-[0.68rem] font-semibold text-teal transition-colors hover:bg-teal/20"
        title="AI organisation is active — click to change in Settings"
      >
        <Sparkles size={11} />
        Using Local AI · {mode.model}
      </Link>
    );
  }

  const reasonLabel: Record<typeof mode.reason, string> = {
    off: "AI is off",
    noModel: "no model set",
    badUrl: "Ollama URL invalid",
  };

  const isWarning = mode.reason !== "off";

  return (
    <Link
      href="/settings"
      className={[
        "inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-[0.68rem] font-semibold transition-colors",
        isWarning
          ? "border-rust/40 bg-rust/10 text-rust hover:bg-rust/20"
          : "border-line bg-sunk text-muted hover:text-ink",
      ].join(" ")}
      title="Click to configure in Settings"
    >
      <Settings size={11} />
      Using basic rules · {reasonLabel[mode.reason]}
    </Link>
  );
}
