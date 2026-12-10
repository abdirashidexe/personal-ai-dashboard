"use client";

import { useState } from "react";
import type { NeedsReview } from "@/lib/schemas";
import { createItem } from "@/db/repositories/items";
import { nanoid } from "nanoid";

interface NeedsReviewCardProps {
  entry: NeedsReview;
  captureId: string;
  onAccepted: () => void;
}

export function NeedsReviewCard({ entry, captureId, onAccepted }: NeedsReviewCardProps) {
  const [title, setTitle] = useState(entry.sourceText);
  const [accepted, setAccepted] = useState(false);

  async function handleAcceptAsTask() {
    await createItem({
      id: nanoid(),
      type: "task",
      title,
      status: "open",
      sourceText: entry.sourceText,
      captureId,
    });
    setAccepted(true);
    onAccepted();
  }

  async function handleAcceptAsEvent() {
    if (!entry.suggestion) return;
    await createItem({
      id: nanoid(),
      type: "event",
      title,
      status: "open",
      sourceText: entry.sourceText,
      captureId,
      date: entry.suggestion.date,
      startTime: entry.suggestion.startTime,
    });
    setAccepted(true);
    onAccepted();
  }

  if (accepted) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-line p-4 opacity-70">
        <p className="text-sm text-muted line-through">{title}</p>
        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-teal">
          Accepted ✓
        </p>
      </div>
    );
  }

  const { suggestion } = entry;

  return (
    <div className="card card-tint pop-rust p-5">
      <p className="mb-2 text-xs font-medium italic text-rust-deep">{entry.reason}</p>

      {suggestion && (
        <p className="mb-3 text-xs text-muted">
          Suggested:{" "}
          <span className="font-medium text-foreground">
            {suggestion.type} today at {suggestion.startTime}
          </span>{" "}
          <span className="italic">(date uncertain — confirm or change below)</span>
        </p>
      )}

      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="field"
      />

      <div className="mt-3 flex flex-wrap gap-2">
        {suggestion && (
          <button
            onClick={handleAcceptAsEvent}
            className="btn btn-primary btn-sm"
          >
            Accept as event
          </button>
        )}
        <button
          onClick={handleAcceptAsTask}
          className={suggestion ? "btn btn-secondary btn-sm" : "btn btn-primary btn-sm"}
        >
          Accept as task
        </button>
      </div>
    </div>
  );
}
