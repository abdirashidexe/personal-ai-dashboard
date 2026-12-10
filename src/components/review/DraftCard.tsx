"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import type { DraftItem } from "@/lib/schemas";
import { ItemEditor } from "@/components/ItemEditor";

interface DraftCardProps {
  draft: DraftItem;
  onChange: (d: DraftItem) => void;
  onAccept: () => void;
  onDiscard: () => void;
}

export function DraftCard({ draft, onChange, onAccept, onDiscard }: DraftCardProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="card pop-olive p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[0.95rem] font-medium text-ink">{draft.title}</p>
            {draft.origin === "ai" && (
              <span className="rounded-full border border-teal/30 bg-teal/10 px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-widest text-teal">
                AI
              </span>
            )}
            {draft.origin === "basic" && (
              <span className="rounded-full border border-line bg-sunk px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-widest text-faint">
                Basic
              </span>
            )}
            {draft.uncertain && (
              <span className="rounded-full border border-mustard/40 bg-mustard/10 px-2 py-0.5 font-mono text-[0.6rem] font-semibold uppercase tracking-widest text-mustard">
                Uncertain
              </span>
            )}
          </div>
          <p className="mt-1 font-mono text-[0.7rem] text-muted">
            {draft.type}
            {draft.category ? ` · ${draft.category}` : ""}
            {draft.dueDate ? ` · due ${draft.dueDate}` : ""}
            {draft.date ? ` · ${draft.date}` : ""}
            {draft.startTime ? ` at ${draft.startTime}` : ""}
            {draft.durationMin ? ` · ${draft.durationMin}m` : ""}
          </p>
          {draft.condition && (
            <p className="mt-1 text-xs font-medium italic text-rust-deep">
              if {draft.condition.text}
            </p>
          )}
          {draft.dependency && (
            <p className="mt-0.5 text-xs italic text-muted">
              after {draft.dependency.text}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setExpanded(!expanded)}
            className="btn btn-ghost btn-sm"
          >
            {expanded ? "Less" : "Edit"}
          </button>
          <button
            onClick={onDiscard}
            className="icon-btn icon-btn-danger"
            title="Discard"
          >
            <X size={15} />
          </button>
          <button
            onClick={onAccept}
            className="icon-btn icon-btn-success"
            title="Accept"
          >
            <Check size={15} strokeWidth={2.5} />
          </button>
        </div>
      </div>
      {expanded && (
        <div className="mt-4 border-t-[1.5px] border-dashed border-line pt-4">
          <ItemEditor draft={draft} onChange={onChange} />
        </div>
      )}
    </div>
  );
}
