"use client";

import { useState, useMemo } from "react";
import { Check, Edit2, Plus } from "lucide-react";
import { Section } from "@/components/Section";
import { ItemEditor } from "@/components/ItemEditor";
import { PageHeader } from "@/components/PageHeader";
import { GoogleCalendarEmbed } from "@/components/GoogleCalendarEmbed";
import { TaskBoard } from "@/components/TaskBoard";
import { DeleteButton } from "@/components/DeleteButton";
import { AddEventForm, AddRoutineForm } from "@/components/AddForms";
import {
  useOpenItems,
  useSettings,
  useCompletionsForDate,
  useItemsCompletedOn,
} from "@/db/hooks";
import { routinesDueToday, bucketTodayTasks } from "@/lib/today";
import { todayStr, formatTime } from "@/lib/time";
import { useGreeting } from "@/lib/greetings";
import { markRoutineDone } from "@/db/repositories/routines";
import { deleteItem, updateItem } from "@/db/repositories/items";
import type { Item, DraftItem } from "@/lib/schemas";

export default function TodayPage() {
  const today = todayStr();
  const items = useOpenItems();       // open + in_progress
  const doneToday = useItemsCompletedOn(today);
  const settings = useSettings();
  const completions = useCompletionsForDate(today);

  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [editDraft, setEditDraft] = useState<DraftItem | null>(null);
  const [addingEvent, setAddingEvent] = useState(false);
  const [addingRoutine, setAddingRoutine] = useState(false);

  const greeting = useGreeting(settings.userName ?? "");

  // ---- Today's events ----
  const todayEvents = useMemo(
    () =>
      items
        .filter((i) => i.type === "event" && i.date === today)
        .sort((a, b) => (a.startTime ?? "") > (b.startTime ?? "") ? 1 : -1),
    [items, today]
  );

  // ---- Task board: To do (by date) / In progress / Waiting ----
  const { todo, inProgress, waiting } = useMemo(
    () => bucketTodayTasks(items, today),
    [items, today]
  );

  // ---- Routines ----
  const routinesItems = useMemo(
    () => routinesDueToday(items, completions, today),
    [items, completions, today]
  );
  const hasRoutines = items.some((i) => i.type === "routine");

  // ---- Edit modal ----
  function openEdit(item: Item) {
    setEditingItem(item);
    setEditDraft({
      id: item.id,
      type: item.type,
      title: item.title,
      category: item.category,
      dueDate: item.dueDate,
      durationMin: item.durationMin,
      condition: item.condition,
      dependency: item.dependency,
      date: item.date,
      startTime: item.startTime,
      endTime: item.endTime,
      recurrence: item.recurrence,
      time: item.time,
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
    });
    setEditingItem(null);
    setEditDraft(null);
  }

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

      {/* Task board: To do / In progress / Done today */}
      <TaskBoard
        todo={todo}
        waiting={waiting}
        inProgress={inProgress}
        doneToday={doneToday}
        use12h={settings.use12h}
        onEdit={openEdit}
      />

      {/* Events today */}
      <Section
        title="Today's events"
        tone="teal"
        action={
          !addingEvent && (
            <AddButton label="Add event" onClick={() => setAddingEvent(true)} />
          )
        }
      >
        {addingEvent && <AddEventForm onClose={() => setAddingEvent(false)} />}
        {todayEvents.length === 0 ? (
          <p className="py-3.5 text-sm italic text-faint">No events today.</p>
        ) : (
          todayEvents.map((item) => (
            <EventRow
              key={item.id}
              item={item}
              use12h={settings.use12h}
              onEdit={openEdit}
            />
          ))
        )}
      </Section>

      {/* Routines */}
      <Section
        title="Routines today"
        tone="olive"
        action={
          !addingRoutine && (
            <AddButton label="Add routine" onClick={() => setAddingRoutine(true)} />
          )
        }
      >
        {addingRoutine && <AddRoutineForm onClose={() => setAddingRoutine(false)} />}
        {routinesItems.length === 0 ? (
          <p className="py-3.5 text-sm italic text-faint">
            {hasRoutines ? "All done for today." : "No routines yet."}
          </p>
        ) : (
          routinesItems.map((item) => (
            <RoutineRow
              key={item.id}
              item={item}
              use12h={settings.use12h}
              onDone={() => markRoutineDone(item.id, today)}
              onEdit={openEdit}
            />
          ))
        )}
      </Section>

      {/* Google Calendar */}
      <details className="group mb-10">
        <summary className="eyebrow flex cursor-pointer select-none items-center gap-2 py-1 transition-colors hover:text-ink">
          <span className="transition-transform group-open:rotate-90 inline-block">▶</span>
          Calendar
        </summary>
        <div className="mt-3">
          <GoogleCalendarEmbed />
        </div>
      </details>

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

// ── Section rows & controls ──────────────────────────────────────────────────

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="btn btn-ghost btn-sm"
    >
      <Plus size={13} />
      Add
    </button>
  );
}

function EventRow({
  item,
  use12h,
  onEdit,
}: {
  item: Item;
  use12h: boolean;
  onEdit: (item: Item) => void;
}) {
  return (
    <div className="flex items-center gap-4 py-3">
      <span className="w-16 flex-shrink-0 text-right font-mono text-xs font-bold text-teal">
        {item.startTime ? formatTime(item.startTime, use12h) : "—"}
      </span>
      <span className="min-w-0 text-[0.95rem] text-ink">{item.title}</span>
      {item.endTime && (
        <span className="font-mono text-xs text-muted">
          → {formatTime(item.endTime, use12h)}
        </span>
      )}
      <div className="ml-auto flex flex-shrink-0 items-center gap-0.5">
        <button onClick={() => onEdit(item)} className="icon-btn" title="Edit">
          <Edit2 size={15} />
        </button>
        <DeleteButton onDelete={() => deleteItem(item.id)} />
      </div>
    </div>
  );
}

function RoutineRow({
  item,
  use12h,
  onDone,
  onEdit,
}: {
  item: Item;
  use12h: boolean;
  onDone: () => void;
  onEdit: (item: Item) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3.5">
      <div className="min-w-0">
        <p className="text-[0.95rem] text-ink">{item.title}</p>
        {item.time && (
          <p className="mt-0.5 font-mono text-xs text-muted">{formatTime(item.time, use12h)}</p>
        )}
      </div>
      <div className="flex flex-shrink-0 items-center gap-0.5">
        <button onClick={() => onEdit(item)} className="icon-btn" title="Edit">
          <Edit2 size={15} />
        </button>
        <DeleteButton onDelete={() => deleteItem(item.id)} />
        <button onClick={onDone} className="btn btn-secondary btn-sm ml-1.5">
          <Check size={12} strokeWidth={3} /> Done
        </button>
      </div>
    </div>
  );
}
