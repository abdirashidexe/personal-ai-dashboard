"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Trash2, SortAsc } from "lucide-react";
import { useUnsortedCaptures, useSortedCaptures, useAllItems, useSettings } from "@/db/hooks";
import { deleteCapture } from "@/db/repositories/captures";
import { startOrganise } from "@/lib/organise/start";
import { updateItem } from "@/db/repositories/items";
import { ItemRow } from "@/components/ItemRow";
import { Section } from "@/components/Section";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import Link from "next/link";

export default function InboxPage() {
  const router = useRouter();
  const unsorted = useUnsortedCaptures();
  const sorted = useSortedCaptures();
  const items = useAllItems();
  const settings = useSettings();

  const [sortingId, setSortingId] = useState<string | null>(null);

  const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

  // Upcoming: non-done tasks with a due date in the future, sorted ascending
  const upcomingItems = useMemo(
    () =>
      items
        .filter(
          (i) =>
            i.type === "task" &&
            i.status !== "done" &&
            i.dueDate &&
            i.dueDate > today
        )
        .sort((a, b) => (a.dueDate! > b.dueDate! ? 1 : -1)),
    [items, today]
  );

  // Later: non-done tasks with no date and no condition
  const laterItems = useMemo(
    () =>
      items.filter(
        (i) =>
          i.type === "task" &&
          i.status !== "done" &&
          !i.dueDate &&
          !i.condition
      ),
    [items]
  );

  // Waiting: tasks with an unresolved or active condition
  const waitingItems = useMemo(
    () =>
      items.filter(
        (i) =>
          i.type === "task" &&
          i.status !== "done" &&
          i.condition &&
          (i.condition.status === "unresolved" || i.condition.status === "active")
      ),
    [items]
  );

  async function handleSort(captureId: string, text: string) {
    setSortingId(captureId);
    try {
      const url = await startOrganise({
        createNew: false,
        captureId,
        text,
        from: "inbox",
      });
      router.push(url);
    } catch {
      setSortingId(null);
    }
  }

  async function handleDeleteCapture(captureId: string) {
    await deleteCapture(captureId);
  }

  const isEmpty =
    unsorted.length === 0 &&
    sorted.length === 0 &&
    upcomingItems.length === 0 &&
    laterItems.length === 0 &&
    waitingItems.length === 0;

  return (
    <div>
      <PageHeader
        title="Inbox"
        eyebrow="Your brain on paper"
        subtitle="Everything you've dumped that isn't for today."
      />

      {/* ── Unsorted dumps ── */}
      {unsorted.length > 0 && (
        <Section title={`Unsorted (${unsorted.length})`} tone="rust">
          <div className="space-y-5">
            {unsorted.map((capture) => (
              <UnsortedCard
                key={capture.id}
                capture={capture}
                isSorting={sortingId === capture.id}
                onSort={() => handleSort(capture.id, capture.text)}
                onDelete={() => handleDeleteCapture(capture.id)}
              />
            ))}
          </div>
        </Section>
      )}

      {/* ── Upcoming (future-dated) ── */}
      {upcomingItems.length > 0 && (
        <Section title={`Upcoming (${upcomingItems.length})`} tone="teal">
          {upcomingItems.map((item) => (
            <ItemRow key={item.id} item={item} use12h={settings.use12h} />
          ))}
        </Section>
      )}

      {/* ── Later ── */}
      {laterItems.length > 0 && (
        <Section title={`Later (${laterItems.length})`} tone="tan">
          {laterItems.map((item) => (
            <ItemRow key={item.id} item={item} use12h={settings.use12h} />
          ))}
        </Section>
      )}

      {/* ── Waiting on a condition ── */}
      {waitingItems.length > 0 && (
        <Section title="Waiting on a condition" tone="mustard">
          {waitingItems.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-[0.95rem] text-ink">{item.title}</p>
                {item.condition && (
                  <p className="mt-0.5 text-xs font-medium italic text-rust-deep">
                    if {item.condition.text}
                  </p>
                )}
              </div>
              <div className="flex flex-shrink-0 gap-1">
                <button
                  onClick={() =>
                    updateItem(item.id, {
                      condition: { ...item.condition!, status: "active" },
                    })
                  }
                  className="btn btn-primary btn-sm"
                >
                  Activate
                </button>
                <button
                  onClick={() =>
                    updateItem(item.id, {
                      condition: { ...item.condition!, status: "dismissed" },
                    })
                  }
                  className="btn btn-ghost btn-sm"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </Section>
      )}

      {/* ── History (collapsed) ── */}
      {sorted.length > 0 && (
        <Section title={`History (${sorted.length})`} tone="teal" bare>
          <details className="group">
            <summary className="eyebrow flex cursor-pointer select-none items-center gap-2 py-1 transition-colors hover:text-ink">
              <ChevronDown
                size={14}
                className="transition-transform group-open:rotate-180"
              />
              Show {sorted.length} sorted dump{sorted.length !== 1 ? "s" : ""}
            </summary>
            <div className="mt-4 space-y-3">
              {sorted.map((capture) => (
                <div
                  key={capture.id}
                  className="rounded-2xl border-2 border-dashed border-line p-4"
                >
                  <p className="font-mono text-xs font-bold text-muted">
                    {new Date(capture.createdAt).toLocaleString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </p>
                  <p className="mt-1.5 line-clamp-2 text-sm text-ink">
                    {capture.text}
                  </p>
                </div>
              ))}
            </div>
          </details>
        </Section>
      )}

      {isEmpty && (
        <EmptyState message="Nothing here yet.">
          <Link href="/" className="btn btn-secondary mt-5">
            Go to Today
          </Link>
        </EmptyState>
      )}
    </div>
  );
}

// ── Unsorted capture card ──────────────────────────────────────────────────────

interface UnsortedCardProps {
  capture: { id: string; text: string; createdAt: string };
  isSorting: boolean;
  onSort: () => void;
  onDelete: () => void;
}

function UnsortedCard({ capture, isSorting, onSort, onDelete }: UnsortedCardProps) {
  const [expanded, setExpanded] = useState(false);
  const preview = capture.text.length > 120 && !expanded
    ? capture.text.slice(0, 120).trimEnd() + "…"
    : capture.text;

  return (
    <div className="card pop-rust p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-xs font-bold text-ink">
          {new Date(capture.createdAt).toLocaleString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </p>
        <button
          onClick={onDelete}
          className="icon-btn icon-btn-danger"
          title="Delete this dump"
          disabled={isSorting}
        >
          <Trash2 size={14} />
        </button>
      </div>

      {/* Text preview */}
      <pre
        className="mb-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink"
        onClick={() => setExpanded((p) => !p)}
        style={{ cursor: capture.text.length > 120 ? "pointer" : "default" }}
      >
        {preview}
      </pre>
      {capture.text.length > 120 && (
        <button
          onClick={() => setExpanded((p) => !p)}
          className="mb-3 text-xs font-semibold text-muted hover:text-ink"
        >
          {expanded ? "Show less" : "Show full dump"}
        </button>
      )}

      {/* Sort action */}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t-[1.5px] border-dashed border-line pt-3">
        <button
          onClick={onSort}
          disabled={isSorting}
          className="btn btn-accent btn-sm"
        >
          <SortAsc size={13} />
          {isSorting ? "Opening…" : "Sort"}
        </button>
      </div>
    </div>
  );
}
