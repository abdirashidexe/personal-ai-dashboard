"use client";

import { useEffect, useState, startTransition } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, Loader, XCircle } from "lucide-react";
import Link from "next/link";
import type { DraftItem, OrganiseResult } from "@/lib/schemas";
import { DraftCard } from "@/components/review/DraftCard";
import { NeedsReviewCard } from "@/components/review/NeedsReviewCard";
import { PageHeader } from "@/components/PageHeader";
import { Section } from "@/components/Section";
import { EmptyState } from "@/components/EmptyState";
import { OrganiserModeChip } from "@/components/OrganiserModeChip";
import { createItem, getItemsByCapture } from "@/db/repositories/items";
import { markCaptureSorted } from "@/db/repositories/captures";
import { useAiOrganise } from "@/lib/ai/useAiOrganise";
import { OllamaHelpInline } from "@/components/review/OllamaHelpInline";

type ReviewData = { result: OrganiseResult; drafts: DraftItem[] } | null;

export default function ReviewPage() {
  const searchParams = useSearchParams();
  const captureId = searchParams.get("capture");
  const from = searchParams.get("from"); // "inbox" | "home" | null

  const backHref = from === "inbox" ? "/inbox" : "/";
  const backLabel = from === "inbox" ? "Back to Inbox" : "Back to Today";

  const [reviewData, setReviewData] = useState<ReviewData>(null);
  const [discarded, setDiscarded] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  // AI streaming state
  const ai = useAiOrganise(captureId);
  const isRunning = ai.status === "running";
  const isWarmingUp = isRunning && ai.processed === 0;

  // Filter out drafts whose sourceText was already saved to this capture
  // (guards against double-saves when re-sorting).
  const [alreadySavedSources, setAlreadySavedSources] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!captureId) return;
    getItemsByCapture(captureId).then((existing) => {
      setAlreadySavedSources(new Set(existing.map((i) => i.sourceText)));
    });
  }, [captureId]);

  // Poll sessionStorage for updates while AI is running (or for instant load on basic path)
  useEffect(() => {
    if (!captureId) return;

    function loadFromStorage() {
      const raw = sessionStorage.getItem(`drafts:${captureId}`);
      if (!raw) return;
      try {
        const parsed: OrganiseResult = JSON.parse(raw);
        startTransition(() => {
          setReviewData((prev) => {
            if (!prev) {
              return { result: parsed, drafts: parsed.drafts };
            }
            const editedById = new Map(prev.drafts.map((d) => [d.id, d]));
            const merged = parsed.drafts.map(
              (d) => editedById.get(d.id) ?? d
            );
            return { result: parsed, drafts: merged };
          });
        });
      } catch {
        // ignore
      }
    }

    loadFromStorage();

    if (!isRunning) return;
    const interval = setInterval(loadFromStorage, 400);
    return () => clearInterval(interval);
  }, [captureId, isRunning, ai.processed]);

  const result = reviewData?.result ?? null;

  // Exclude already-saved drafts from the visible list
  const drafts = (reviewData?.drafts ?? []).filter(
    (d) => !alreadySavedSources.has(d.sourceText)
  );

  const pending = drafts.filter(
    (d) => !accepted.has(d.id) && !discarded.has(d.id)
  );
  const totalReviewable = drafts.length + (result?.needsReview.length ?? 0);

  // Mark capture sorted once all pending items are handled (and AI is done).
  // Must be called unconditionally before any early returns.
  const allHandled = !isRunning && pending.length === 0 && drafts.length > 0;
  useEffect(() => {
    if (allHandled && captureId) {
      markCaptureSorted(captureId);
    }
  }, [allHandled, captureId]);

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

  if (!result && !isRunning) {
    return (
      <div className="py-16 text-center font-display text-lg italic text-muted">
        Loading…
      </div>
    );
  }

  if (done) {
    return (
      <EmptyState message="Done! Items saved.">
        <Link href={backHref} className="btn btn-primary mt-5">
          {backLabel}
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
    if (captureId) await markCaptureSorted(captureId);
    setSaving(false);
    setDone(true);
  }

  async function acceptDraft(draft: DraftItem) {
    // Strip review-only fields before persisting.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { origin: _o, uncertain: _u, ...clean } = draft;
    await createItem({ ...clean, status: "open" });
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

  return (
    <div>
      <PageHeader
        title="Review your items"
        eyebrow="Fresh off the press"
        leading={
          <Link
            href={backHref}
            title={backLabel}
            className="mt-7 grid size-9 shrink-0 place-items-center rounded-full border-2 border-outline bg-card text-ink shadow-[2px_2px_0_0_var(--mustard)] transition-colors hover:bg-mustard hover:text-on-mustard"
          >
            <ChevronLeft size={18} />
          </Link>
        }
        subtitle={
          <OrganiserModeChip />
        }
      />

      {/* AI progress bar */}
      {isRunning && (
        <div className="mb-6 rounded-2xl border-2 border-outline bg-card p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-muted">
              {isWarmingUp ? (
                <>
                  <Loader size={14} className="animate-spin text-teal" />
                  <span>Warming up the local model…</span>
                </>
              ) : (
                <>
                  <Loader size={14} className="animate-spin text-teal" />
                  <span>
                    Organising {ai.processed} of {ai.total}…
                  </span>
                </>
              )}
            </div>
            <button
              onClick={ai.cancel}
              className="flex items-center gap-1.5 rounded-full border-2 border-outline px-3 py-1 text-xs font-semibold text-muted transition-colors hover:border-danger hover:text-danger"
            >
              <XCircle size={12} />
              Cancel
            </button>
          </div>
          {!isWarmingUp && ai.total > 0 && (
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-teal transition-all"
                style={{ width: `${(ai.processed / ai.total) * 100}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Transport error help */}
      {ai.transportError && <OllamaHelpInline />}

      {/* Needs-review entries */}
      {(result?.needsReview.length ?? 0) > 0 && (
        <Section title="Needs review" tone="mustard" bare>
          <div className="space-y-5">
            {result!.needsReview.map((nr, i) => (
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
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-teal">
                  Accepted ✓
                </p>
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
                <p className="mt-1 text-xs font-semibold uppercase tracking-[0.14em] text-faint">
                  Discarded
                </p>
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

        {/* Skeleton placeholders while AI is processing */}
        {isRunning && drafts.length === 0 && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="animate-pulse rounded-2xl border-2 border-dashed border-line p-5"
              >
                <div className="mb-2 h-4 w-3/4 rounded bg-line" />
                <div className="h-3 w-1/4 rounded bg-line" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Accept all — only once AI is done or for basic path */}
      {!isRunning && pending.length > 0 && (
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

      {!isRunning && totalReviewable === 0 && !done && (
        <EmptyState message="Nothing to review.">
          <Link href={backHref} className="btn btn-secondary mt-5">
            {backLabel}
          </Link>
        </EmptyState>
      )}

      {!isRunning && pending.length === 0 && drafts.length > 0 && !done && (
        <div className="py-4 text-center">
          <Link href={backHref} className="btn btn-primary">
            {backLabel}
          </Link>
        </div>
      )}
    </div>
  );
}
