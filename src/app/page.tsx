"use client";

import { useState, useMemo } from "react";
import { Check, RefreshCw, Zap } from "lucide-react";
import { CaptureBox } from "@/components/CaptureBox";
import { ItemRow } from "@/components/ItemRow";
import { Section } from "@/components/Section";
import { ItemEditor } from "@/components/ItemEditor";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { useOpenItems, useSettings, useCompletionsForDate } from "@/db/hooks";
import { routinesDueToday, suggestNextAction, suggestionReason } from "@/lib/today";
import { todayStr, greeting, formatTime } from "@/lib/time";
import { markRoutineDone } from "@/db/repositories/routines";
import { updateItem } from "@/db/repositories/items";
import type { Item, DraftItem } from "@/lib/schemas";

export default function TodayPage() {
  const today = todayStr();
  const items = useOpenItems();
  const settings = useSettings();
  const completions = useCompletionsForDate(today);

  const [dismissedSuggestions, setDismissedSuggestions] = useState<Set<string>>(new Set());
  const [acceptedSuggestion, setAcceptedSuggestion] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [editDraft, setEditDraft] = useState<DraftItem | null>(null);

  const now = new Date();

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

  const priorityItems = useMemo(
    () => [...dueTodayTasks, ...highPriorityTasks],
    [dueTodayTasks, highPriorityTasks]
  );

  const routinesItems = useMemo(
    () => routinesDueToday(items, completions, today),
    [items, completions, today]
  );

  const conditionalItems = useMemo(
    () =>
      items.filter(
        (i) =>
          i.type === "task" &&
          i.condition &&
          (i.condition.status === "unresolved" || i.condition.status === "active")
      ),
    [items]
  );

  const unscheduledTasks = useMemo(
    () =>
      items.filter(
        (i) =>
          i.type === "task" &&
          !i.dueDate &&
          !i.condition &&
          i.priority !== "high"
      ),
    [items]
  );

  // ---- Suggested next action ----
  const skippedIds = useMemo(() => {
    const ids = new Set(dismissedSuggestions);
    if (acceptedSuggestion) ids.add(acceptedSuggestion);
    return ids;
  }, [dismissedSuggestions, acceptedSuggestion]);

  const suggestion = useMemo(
    () => suggestNextAction(items, today, now, skippedIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, today, skippedIds]
  );

  const reason = suggestion ? suggestionReason(suggestion, today, now) : "";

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

  return (
    <div>
      <PageHeader
        bouncy
        title={greeting()}
        eyebrow={new Date().toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
      />

      {/* Capture */}
      <CaptureBox />

      {/* Events today */}
      {todayEvents.length > 0 && (
        <Section title="Today's events" tone="teal">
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
        </Section>
      )}

      {/* Suggested next action */}
      {suggestion && (
        <div className="card card-tint pop-rust relative mb-12 p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <span className="grid size-11 flex-shrink-0 place-items-center rounded-full border-2 border-outline bg-mustard text-on-mustard">
              <Zap size={18} strokeWidth={2.5} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="eyebrow mb-1">Suggested next action</p>
              <p className="font-display text-xl font-bold leading-snug text-ink">{suggestion.title}</p>
              <p className="mt-1 text-sm text-muted">{reason}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 sm:pl-15">
            <button
              onClick={() => setAcceptedSuggestion(suggestion.id)}
              className="btn btn-primary btn-sm"
            >
              <Check size={12} strokeWidth={3} /> Accept
            </button>
            <button
              onClick={() => setDismissedSuggestions((p) => new Set(p).add(suggestion.id))}
              className="btn btn-ghost btn-sm"
            >
              Dismiss
            </button>
            <button
              onClick={() => setDismissedSuggestions((p) => new Set(p).add(suggestion.id))}
              className="btn btn-ghost btn-sm"
            >
              <RefreshCw size={11} /> Pick another
            </button>
          </div>
        </div>
      )}

      {/* Priority tasks */}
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

      {/* Conditional items */}
      {conditionalItems.length > 0 && (
        <Section title="Conditional" tone="mustard">
          {conditionalItems.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-3 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-[0.95rem] text-ink">{item.title}</p>
                {item.condition && (
                  <p className="mt-0.5 text-xs font-medium italic text-rust-deep">if {item.condition.text}</p>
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

      {/* Unscheduled tasks */}
      {unscheduledTasks.length > 0 && (
        <Section title="Unscheduled" tone="tan">
          {unscheduledTasks.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              use12h={settings.use12h}
              onEdit={openEdit}
            />
          ))}
        </Section>
      )}

      {items.length === 0 && (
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
