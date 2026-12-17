"use client";

import { useState, useMemo, useEffect } from "react";
import { Check, Zap, X, Play } from "lucide-react";
import { CaptureBox } from "@/components/CaptureBox";
import { ItemRow } from "@/components/ItemRow";
import { Section } from "@/components/Section";
import { ItemEditor } from "@/components/ItemEditor";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { GoogleCalendarEmbed } from "@/components/GoogleCalendarEmbed";
import {
  useOpenItems,
  useSettings,
  useCompletionsForDate,
  useUnsortedCaptures,
  useAllItems,
  useActiveFocusSession,
} from "@/db/hooks";
import { routinesDueToday, suggestNextAction, suggestionReason } from "@/lib/today";
import { todayStr, formatTime } from "@/lib/time";
import { useGreeting } from "@/lib/greetings";
import { markRoutineDone } from "@/db/repositories/routines";
import { updateItem, markDone } from "@/db/repositories/items";
import { startSession } from "@/db/repositories/focus";
import type { Item, DraftItem } from "@/lib/schemas";
import Link from "next/link";

/** Persist skipped suggestion IDs in localStorage, keyed by date. */
function useSkippedSuggestions(today: string): [Set<string>, (id: string) => void] {
  const storageKey = `skipped-suggestions:${today}`;

  const [skipped, setSkipped] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set();
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
    } catch {
      return new Set();
    }
  });

  function skip(id: string) {
    setSkipped((prev) => {
      const next = new Set(prev).add(id);
      try {
        localStorage.setItem(storageKey, JSON.stringify([...next]));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }

  // Clear skips from previous days
  useEffect(() => {
    if (typeof window === "undefined") return;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("skipped-suggestions:") && key !== storageKey) {
        localStorage.removeItem(key);
      }
    }
  }, [storageKey]);

  return [skipped, skip];
}

export default function TodayPage() {
  const today = todayStr();
  const items = useOpenItems();
  const allItems = useAllItems();
  const settings = useSettings();
  const completions = useCompletionsForDate(today);
  const unsortedCaptures = useUnsortedCaptures();
  const activeSession = useActiveFocusSession();

  const [acceptedSuggestion, setAcceptedSuggestion] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [editDraft, setEditDraft] = useState<DraftItem | null>(null);
  const [startFocusError, setStartFocusError] = useState<string | null>(null);

  const now = new Date();
  const greeting = useGreeting(settings.userName ?? "");

  // ---- Categorise items ----
  const todayEvents = useMemo(
    () =>
      items
        .filter((i) => i.type === "event" && i.date === today)
        .sort((a, b) => (a.startTime ?? "") > (b.startTime ?? "") ? 1 : -1),
    [items, today]
  );

  const dueTodayTasks = useMemo(
    () =>
      items.filter(
        (i) =>
          i.type === "task" &&
          i.dueDate === today &&
          !i.condition
      ),
    [items, today]
  );

  const overdueTasks = useMemo(
    () =>
      items.filter(
        (i) =>
          i.type === "task" &&
          i.dueDate &&
          i.dueDate < today &&
          !i.condition
      ),
    [items, today]
  );

  const highPriorityTasks = useMemo(
    () =>
      items.filter(
        (i) =>
          i.type === "task" &&
          i.priority === "high" &&
          i.dueDate !== today &&
          !i.condition
      ),
    [items, today]
  );

  const routinesItems = useMemo(
    () => routinesDueToday(items, completions, today),
    [items, completions, today]
  );

  // ---- Do next ----
  const [skipped, skip] = useSkippedSuggestions(today);

  const skippedIds = useMemo(() => {
    const ids = new Set(skipped);
    if (acceptedSuggestion) ids.add(acceptedSuggestion);
    return ids;
  }, [skipped, acceptedSuggestion]);

  const suggestion = useMemo(
    () => suggestNextAction(items, today, now, skippedIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, today, skippedIds]
  );

  const reason = suggestion ? suggestionReason(suggestion, today, now) : "";

  // Priority items — exclude whatever is showing in "Do next"
  const priorityItems = useMemo(() => {
    const suggestionId = suggestion?.id;
    return [...dueTodayTasks, ...overdueTasks, ...highPriorityTasks].filter(
      (i) => i.id !== suggestionId
    );
  }, [dueTodayTasks, overdueTasks, highPriorityTasks, suggestion]);

  // ---- Inbox summary ----
  const laterCount = useMemo(
    () =>
      allItems.filter(
        (i) =>
          i.type === "task" &&
          i.status === "open" &&
          !i.dueDate &&
          !i.condition
      ).length,
    [allItems]
  );
  const conditionCount = useMemo(
    () =>
      allItems.filter(
        (i) =>
          i.type === "task" &&
          i.status === "open" &&
          i.condition &&
          (i.condition.status === "unresolved" || i.condition.status === "active")
      ).length,
    [allItems]
  );
  const inboxCount = laterCount + conditionCount;
  const unsortedCount = unsortedCaptures.length;

  // ---- Edit modal ----
  function openEdit(item: Item) {
    setEditingItem(item);
    setEditDraft({
      id: item.id,
      type: item.type,
      title: item.title,
      category: item.category,
      sourceText: item.sourceText,
      captureId: item.captureId,
      datePhrase: item.datePhrase,
      priority: item.priority,
      dueDate: item.dueDate,
      durationMin: item.durationMin,
      condition: item.condition,
      dependency: item.dependency,
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      recurrence: item.recurrence,
      time: item.time,
      listName: item.listName,
    });
  }

  async function saveEdit() {
    if (!editingItem || !editDraft) return;
    await updateItem(editingItem.id, {
      type: editDraft.type,
      title: editDraft.title,
      category: editDraft.category,
      dueDate: editDraft.dueDate,
      durationMin: editDraft.durationMin,
      condition: editDraft.condition,
      dependency: editDraft.dependency,
      date: editDraft.date,
      startTime: editDraft.startTime,
      endTime: editDraft.endTime,
      recurrence: editDraft.recurrence,
      time: editDraft.time,
      listName: editDraft.listName,
      priority: editDraft.priority,
    });
    setEditingItem(null);
    setEditDraft(null);
  }

  async function handleStartFocus(title: string) {
    setStartFocusError(null);
    try {
      await startSession(title);
    } catch (e) {
      setStartFocusError(e instanceof Error ? e.message : "Could not start focus session");
    }
  }

  const hasAnything =
    todayEvents.length > 0 ||
    priorityItems.length > 0 ||
    routinesItems.length > 0 ||
    suggestion !== null;

  return (
    <div>
      <PageHeader
        bouncy
        title={greeting ?? "\u00a0"}
        eyebrow={new Date().toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
      />

      {/* Capture */}
      <CaptureBox />

      {/* Events today + calendar */}
      <Section title="Today's events" tone="teal" bare>
        {todayEvents.length > 0 && (
          <div className="mb-4">
            {todayEvents.map((item) => (
              <div key={item.id} className="flex items-center gap-4 py-3">
                <span className="w-16 flex-shrink-0 text-right font-mono text-xs font-bold text-teal">
                  {item.startTime ? formatTime(item.startTime, settings.use12h) : "—"}
                </span>
                <span className="text-[0.95rem] text-ink">{item.title}</span>
                {item.endTime && (
                  <span className="font-mono text-xs text-muted">
                    → {formatTime(item.endTime, settings.use12h)}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        <details className="group">
          <summary className="eyebrow flex cursor-pointer select-none items-center gap-2 py-1 transition-colors hover:text-ink">
            <span className="transition-transform group-open:rotate-90 inline-block">▶</span>
            Calendar
          </summary>
          <div className="mt-3">
            <GoogleCalendarEmbed />
          </div>
        </details>
      </Section>

      {/* Do next */}
      {suggestion && (
        <div className="card card-tint pop-rust relative mb-12 p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <span className="grid size-11 flex-shrink-0 place-items-center rounded-full border-2 border-outline bg-mustard text-on-mustard">
              <Zap size={18} strokeWidth={2.5} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="eyebrow mb-1">Do next</p>
              <p className="font-display text-xl font-bold leading-snug text-ink">{suggestion.title}</p>
              {reason && <p className="mt-1 text-sm text-muted">{reason}</p>}
            </div>
          </div>
          {startFocusError && (
            <p className="mt-3 text-sm text-danger sm:pl-15">{startFocusError}</p>
          )}
          <div className="mt-5 flex flex-wrap gap-2 sm:pl-15">
            <button
              onClick={() => handleStartFocus(suggestion.title)}
              disabled={!!activeSession}
              className="btn btn-primary btn-sm"
              title={activeSession ? "A focus session is already running" : "Start a timed focus session for this item"}
            >
              <Play size={12} strokeWidth={2.5} /> Start focus
            </button>
            <button
              onClick={async () => {
                await markDone(suggestion.id);
                setAcceptedSuggestion(suggestion.id);
              }}
              className="btn btn-secondary btn-sm"
            >
              <Check size={12} strokeWidth={3} /> Done
            </button>
            <button
              onClick={() => skip(suggestion.id)}
              className="btn btn-ghost btn-sm"
            >
              <X size={12} /> Skip
            </button>
          </div>
        </div>
      )}

      {/* Priority tasks (due today, overdue, high priority) */}
      {priorityItems.length > 0 && (
        <Section title="Priorities" tone="rust">
          {priorityItems.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              use12h={settings.use12h}
              onEdit={openEdit}
            />
          ))}
        </Section>
      )}

      {/* Routines */}
      {routinesItems.length > 0 && (
        <Section title="Routines today" tone="olive">
          {routinesItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 py-3.5">
              <div>
                <p className="text-[0.95rem] text-ink">{item.title}</p>
                {item.time && (
                  <p className="mt-0.5 font-mono text-xs text-muted">{formatTime(item.time, settings.use12h)}</p>
                )}
              </div>
              <button
                onClick={() => markRoutineDone(item.id, today)}
                className="btn btn-secondary btn-sm"
              >
                <Check size={12} strokeWidth={3} /> Done
              </button>
            </div>
          ))}
        </Section>
      )}

      {/* Inbox summary link */}
      {(unsortedCount > 0 || inboxCount > 0) && (
        <Link
          href="/inbox"
          className="mb-12 flex items-center justify-between rounded-2xl border-2 border-dashed border-line px-5 py-4 text-sm text-muted transition-colors hover:border-outline hover:text-ink"
        >
          <span className="font-semibold">Inbox</span>
          <span>
            {[
              unsortedCount > 0 && `${unsortedCount} unsorted dump${unsortedCount !== 1 ? "s" : ""}`,
              inboxCount > 0 && `${inboxCount} later`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </Link>
      )}

      {!hasAnything && items.length === 0 && (
        <EmptyState message="Your day is clear. Add something above." />
      )}

      {/* Edit modal */}
      {editingItem && editDraft && (
        <div className="fixed inset-0 z-30 flex items-end justify-center bg-scrim p-4 backdrop-blur-[2px] sm:items-center">
          <div className="card pop-mustard max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
            <h3 className="mb-5 font-display text-2xl font-bold text-ink">Edit item</h3>
            <ItemEditor draft={editDraft} onChange={setEditDraft} />
            <div className="mt-6 flex justify-end gap-2 border-t-[1.5px] border-dashed border-line pt-5">
              <button
                onClick={() => { setEditingItem(null); setEditDraft(null); }}
                className="btn btn-ghost"
              >
                Cancel
              </button>
              <button
                onClick={saveEdit}
                className="btn btn-primary"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
