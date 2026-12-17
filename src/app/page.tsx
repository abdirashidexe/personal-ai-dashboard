"use client";

import { useState, useMemo } from "react";
import { Check } from "lucide-react";
import { CaptureBox } from "@/components/CaptureBox";
import { Section } from "@/components/Section";
import { ItemEditor } from "@/components/ItemEditor";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { GoogleCalendarEmbed } from "@/components/GoogleCalendarEmbed";
import { TaskBoard } from "@/components/TaskBoard";
import {
  useOpenItems,
  useSettings,
  useCompletionsForDate,
  useUnsortedCaptures,
  useAllItems,
  useItemsCompletedOn,
} from "@/db/hooks";
import { routinesDueToday, bucketTodayTasks } from "@/lib/today";
import { todayStr, formatTime } from "@/lib/time";
import { useGreeting } from "@/lib/greetings";
import { markRoutineDone } from "@/db/repositories/routines";
import { updateItem } from "@/db/repositories/items";
import type { Item, DraftItem } from "@/lib/schemas";
import Link from "next/link";

export default function TodayPage() {
  const today = todayStr();
  const items = useOpenItems();       // open + in_progress
  const doneToday = useItemsCompletedOn(today);
  const allItems = useAllItems();
  const settings = useSettings();
  const completions = useCompletionsForDate(today);
  const unsortedCaptures = useUnsortedCaptures();

  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [editDraft, setEditDraft] = useState<DraftItem | null>(null);

  const greeting = useGreeting(settings.userName ?? "");

  // ---- Today's events ----
  const todayEvents = useMemo(
    () =>
      items
        .filter((i) => i.type === "event" && i.date === today)
        .sort((a, b) => (a.startTime ?? "") > (b.startTime ?? "") ? 1 : -1),
    [items, today]
  );

  // ---- Task board buckets ----
  const { priorities, todo, inProgress, futureCount } = useMemo(
    () => bucketTodayTasks(items, today),
    [items, today]
  );

  // ---- Routines ----
  const routinesItems = useMemo(
    () => routinesDueToday(items, completions, today),
    [items, completions, today]
  );

  // ---- Inbox summary ----
  const laterCount = useMemo(
    () =>
      allItems.filter(
        (i) =>
          i.type === "task" &&
          i.status !== "done" &&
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
          i.status !== "done" &&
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

  const hasAnything =
    todayEvents.length > 0 ||
    priorities.length > 0 ||
    todo.length > 0 ||
    inProgress.length > 0 ||
    doneToday.length > 0 ||
    routinesItems.length > 0;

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

      {/* Task board: Priorities / To do / In progress / Done today */}
      <TaskBoard
        priorities={priorities}
        todo={todo}
        inProgress={inProgress}
        doneToday={doneToday}
        futureCount={futureCount}
        use12h={settings.use12h}
        onEdit={openEdit}
      />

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
          className="mb-4 flex items-center justify-between rounded-2xl border-2 border-dashed border-line px-5 py-4 text-sm text-muted transition-colors hover:border-outline hover:text-ink"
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
