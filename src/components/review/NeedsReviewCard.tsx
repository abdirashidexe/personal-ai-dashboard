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

  async function handleAccept() {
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

  return (
    <div className="card card-tint pop-rust p-5">
      <p className="mb-2 text-xs font-medium italic text-rust-deep">{entry.reason}</p>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="field"
      />
      <button onClick={handleAccept} className="btn btn-primary btn-sm mt-3">
        Accept as task
      </button>
    </div>
  );
}
