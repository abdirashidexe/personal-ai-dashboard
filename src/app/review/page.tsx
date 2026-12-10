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
import { createItem } from "@/db/repositories/items";
import { useAiOrganise } from "@/lib/ai/useAiOrganise";
import { OllamaHelpInline } from "@/components/review/OllamaHelpInline";

type ReviewData = { result: OrganiseResult; drafts: DraftItem[] } | null;

export default function ReviewPage() {
  const searchParams = useSearchParams();
  const captureId = searchParams.get("capture");

  const [reviewData, setReviewData] = useState<ReviewData>(null);
  const [discarded, setDiscarded] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  // AI streaming state
  const ai = useAiOrganise(captureId);
  const isRunning = ai.status === "running";
  const isWarmingUp = isRunning && ai.processed === 0;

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
            // Merge new drafts in — accept/discard state stays intact.
            if (!prev) {
              return { result: parsed, drafts: parsed.drafts };
            }
            // Preserve any edits the user has already made.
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
    // Poll while AI is running to pick up each batch as it arrives.
    const interval = setInterval(loadFromStorage, 400);
    return () => clearInterval(interval);
  }, [captureId, isRunning, ai.processed]);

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
        <Link href="/" className="btn btn-primary mt-5">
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

  const pending = drafts.filter(
    (d) => !accepted.has(d.id) && !discarded.has(d.id)
  );
  const totalReviewable = drafts.length + (result?.needsReview.length ?? 0);

  // ---- Derive origin label for subtitle ----
  const aiCount = drafts.filter((d) => d.origin === "ai").length;
  const basicCount = drafts.filter((d) => d.origin !== "ai").length;
  let organiserLabel = "Basic organisation (no AI)";
  if (aiCount > 0 && basicCount === 0) {
    organiserLabel = "AI organisation";
  } else if (aiCount > 0 && basicCount > 0) {
    organiserLabel = "AI + Basic organisation";
  }
  // While still running, don't show a label yet.
  const showLabel = !isRunning || ai.processed > 0;

  const linesIn = result?.linesIn ?? (isRunning ? ai.total : 0);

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
            {linesIn} line{linesIn !== 1 ? "s" : ""} in &rarr;{" "}
            {totalReviewable} item{totalReviewable !== 1 ? "s" : ""} out
            {showLabel && (
              <>
                {" · "}
                <span className="font-medium text-ink">{organiserLabel}</span>
              </>
            )}
          </>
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

      {!isRunning && pending.length === 0 && drafts.length > 0 && !done && (
        <div className="py-4 text-center">
          <Link href="/" className="btn btn-primary">
            Back to Today
          </Link>
        </div>
      )}
    </div>
  );
}

