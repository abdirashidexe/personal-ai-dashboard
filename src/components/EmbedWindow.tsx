"use client";

import { useState, type ReactNode } from "react";
import { RefreshCw, ExternalLink } from "lucide-react";

interface EmbedWindowProps {
  /** Window title shown in the title bar */
  title: string;
  /** URL loaded inside the iframe */
  src: string;
  /** URL for the "open in new tab" button (falls back to `src`) */
  openUrl?: string;
  /** Iframe height in pixels (default 600) */
  height?: number;
  /** Optional content rendered to the left of the action buttons in the title bar */
  toolbar?: ReactNode;
}

export function EmbedWindow({
  title,
  src,
  openUrl,
  height = 600,
  toolbar,
}: EmbedWindowProps) {
  // Bumping this key forces the iframe to remount (= reload its src).
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="card pop-teal overflow-hidden">
      {/* ── Title bar ── */}
      <div className="flex items-center gap-2 border-b-2 border-outline bg-paper/60 px-4 py-2.5">
        {/* Traffic-light dots (purely decorative) */}
        <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
          <span className="size-3 rounded-full border-[1.5px] border-outline bg-rust/70" />
          <span className="size-3 rounded-full border-[1.5px] border-outline bg-mustard/70" />
          <span className="size-3 rounded-full border-[1.5px] border-outline bg-olive/70" />
        </div>

        {/* Title */}
        <span className="eyebrow ml-1 select-none truncate text-[0.65rem]">{title}</span>

        {/* Spacer + optional toolbar slot */}
        <div className="ml-auto flex items-center gap-1">
          {toolbar}

          {/* Refresh */}
          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            className="icon-btn"
            title="Refresh"
            aria-label="Refresh embed"
          >
            <RefreshCw size={13} />
          </button>

          {/* Open in new tab */}
          <a
            href={openUrl ?? src}
            target="_blank"
            rel="noopener noreferrer"
            className="icon-btn"
            title="Open in new tab"
            aria-label="Open in new tab"
          >
            <ExternalLink size={13} />
          </a>
        </div>
      </div>

      {/* ── Iframe body ── */}
      <iframe
        key={refreshKey}
        src={src}
        title={title}
        loading="lazy"
        className="block w-full"
        style={{ height, border: "none" }}
      />
    </div>
  );
}
