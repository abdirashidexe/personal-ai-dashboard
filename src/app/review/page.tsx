"use client";

import { useEffect, useState, startTransition } from "react";
import { useSearchParams } from "next/navigation";
import { Check, X, ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { DraftItem, NeedsReview, OrganiseResult } from "@/lib/schemas";
import { ItemEditor } from "@/components/ItemEditor";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { EmptyState } from "@/components/EmptyState";
import { createItem } from "@/db/repositories/items";
import { nanoid } from "nanoid";

type ReviewData = { result: OrganiseResult; drafts: DraftItem[] } | null;

export default function ReviewPage() {
  const searchParams = useSearchParams();
  const captureId = searchParams.get("capture");

  const [reviewData, setReviewData] = useState<ReviewData>(null);
  const [discarded, setDiscarded] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  // Read from sessionStorage once after navigation — single setState call.
  useEffect(() => {
    if (!captureId) return;
    const raw = sessionStorage.getItem(`drafts:${captureId}`);
    if (!raw) return;
    try {
      const parsed: OrganiseResult = JSON.parse(raw);
      startTransition(() => {
        setReviewData({ result: parsed, drafts: parsed.drafts });
      });
    } catch {
      // ignore
    }
  }, [captureId]);

  const result = reviewData?.result ?? null;
  const drafts = reviewData?.drafts ?? [];

  function setDrafts(updater: (prev: DraftItem[]) => DraftItem[]) {
    setReviewData((prev) =>
      prev ? { ...prev, drafts: updater(prev.drafts) } : prev
    );
  }

  if (!captureId) {
    return (
      <EmptyState message="No capture found.">
        <Link href="/" className="btn btn-secondary mt-5">
          Back to Today
        </Link>
      </EmptyState>
    );
  }

  if (!result) {
    return (
      <div className="py-16 text-center font-display text-lg italic text-muted">Loading…</div>
    );
  }

  if (done) {
    return (
      <EmptyState message="Done! Items saved.">
        <Link
          href="/"
          className="btn btn-primary mt-5"
        >
          Back to Today
        </Link>
      </EmptyState>
    );
  }

  async function handleAcceptAll() {
    setSaving(true);
    for (const draft of drafts) {
      if (!discarded.has(draft.id)) {
        await acceptDraft(draft);
      }
    }
    setSaving(false);
    setDone(true);
  }

  async function acceptDraft(draft: DraftItem) {
    await createItem({
      ...draft,
      status: "open",
    });
    setAccepted((prev) => new Set(prev).add(draft.id));
  }

  async function handleAccept(draft: DraftItem) {
    await acceptDraft(draft);
  }

  function handleDiscard(id: string) {
    setDiscarded((prev) => new Set(prev).add(id));
  }

  function handleUpdate(updated: DraftItem) {
    setDrafts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  }

  const pending = drafts.filter(
    (d) => !accepted.has(d.id) && !discarded.has(d.id)
  );
  const totalReviewable = drafts.length + result.needsReview.length;

  return (
    <div>
      <PageHeader
        title="Review your items"
        eyebrow="Fresh off the press"
        leading={
          <Link
            href="/"
            title="Back to Today"
            className="mt-7 grid size-9 shrink-0 place-items-center rounded-full border-2 border-outline bg-card text-ink shadow-[2px_2px_0_0_var(--mustard)] transition-colors hover:bg-mustard hover:text-on-mustard"
          >
            <ChevronLeft size={18} />
          </Link>
        }
        subtitle={
          <>
            {result.linesIn} line{result.linesIn !== 1 ? "s" : ""} in &rarr;{" "}
            {totalReviewable} item{totalReviewable !== 1 ? "s" : ""} out
            {" · "}
            <span className="font-medium text-ink">Basic organisation</span>
          </>
        }
      />

      {/* Needs-review entries */}
      {result.needsReview.length > 0 && (
        <Section title="Needs review" tone="mustard" bare>
          <div className="space-y-5">
            {result.needsReview.map((nr, i) => (
              <NeedsReviewCard
                key={i}
                entry={nr}
                captureId={captureId}
                onAccepted={() => {}}
              />
            ))}
          </div>
        </Section>
      )}

      {/* Draft items */}
      <div className="mb-8 space-y-5">
        {drafts.map((draft) => {
          if (accepted.has(draft.id)) {
            return (
              <div
                key={draft.id}
                className="rounded-2xl border-2 border-dashed border-line p-4 opacity-70"
              >
                <p className="text-sm text-muted line-through">{draft.title}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-teal">Accepted ✓</p>
              </div>
            );
          }
          if (discarded.has(draft.id)) {
            return (
              <div
                key={draft.id}
                className="rounded-2xl border-2 border-dashed border-line p-4 opacity-50"
              >
                <p className="text-sm text-faint line-through">{draft.title}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-faint">Discarded</p>
              </div>
            );
          }
          return (
            <DraftCard
              key={draft.id}
              draft={draft}
              onChange={handleUpdate}
              onAccept={() => handleAccept(draft)}
              onDiscard={() => handleDiscard(draft.id)}
            />
          );
        })}
      </div>

      {/* Accept all button */}
      {pending.length > 0 && (
        <div className="flex items-center justify-between border-t-[3px] border-dotted border-line pt-5">
          <p className="eyebrow">
            {pending.length} item{pending.length !== 1 ? "s" : ""} pending
          </p>
          <button
            onClick={handleAcceptAll}
            disabled={saving}
            className="btn btn-accent"
          >
            {saving ? "Saving…" : "Accept all"}
          </button>
        </div>
      )}

      {pending.length === 0 && drafts.length > 0 && !done && (
        <div className="py-4 text-center">
          <Link
            href="/"
            className="btn btn-primary"
          >
            Back to Today
          </Link>
        </div>
      )}
    </div>
  );
}

// ---- Sub-components ----

function DraftCard({
  draft,
  onChange,
  onAccept,
  onDiscard,
}: {
  draft: DraftItem;
  onChange: (d: DraftItem) => void;
  onAccept: () => void;
  onDiscard: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="card pop-olive p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <p className="text-[0.95rem] font-medium text-ink">{draft.title}</p>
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

function NeedsReviewCard({
  entry,
  captureId,
  onAccepted,
}: {
  entry: NeedsReview;
  captureId: string;
  onAccepted: () => void;
}) {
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
        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-teal">Accepted ✓</p>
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
      <button
        onClick={handleAccept}
        className="btn btn-primary btn-sm mt-3"
      >
        Accept as task
      </button>
    </div>
  );
}
