"use client";

import { useId, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { createItem } from "@/db/repositories/items";
import { CATEGORY_LABELS, CategorySchema, type Category } from "@/lib/schemas";
import { formatDate, todayStr } from "@/lib/time";

// ---------------------------------------------------------------------------
// Task — always visible at the top of the To do list
// ---------------------------------------------------------------------------
export function AddTaskForm() {
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [category, setCategory] = useState<Category | "">("");
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      await createItem({
        type: "task",
        title: trimmed,
        status: "open",
        sourceText: trimmed,
        dueDate: dueDate || undefined,
        category: category || undefined,
      });
      setTitle("");
      setDueDate("");
      setCategory("");
      titleRef.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
      <input
        ref={titleRef}
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a task…"
        aria-label="Task"
        className="field min-w-0 flex-[1_1_16rem]"
      />
      <input
        type="date"
        value={dueDate}
        onChange={(e) => setDueDate(e.target.value)}
        aria-label="Due date"
        title="Due date (leave empty for Someday)"
        className="field w-auto flex-1 sm:flex-none"
      />
      <select
        value={category}
        onChange={(e) => setCategory(e.target.value as Category | "")}
        aria-label="Tag"
        className="field w-auto flex-1 sm:flex-none"
      >
        <option value="">No tag</option>
        {CategorySchema.options.map((c) => (
          <option key={c} value={c}>
            {CATEGORY_LABELS[c]}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={!title.trim() || busy}
        className="btn btn-primary"
      >
        <Plus size={15} />
        Add
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Event — opened from the "Today's events" section
// ---------------------------------------------------------------------------
export function AddEventForm({ onClose }: { onClose: () => void }) {
  const today = todayStr();
  const ids = useId();
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedFor, setSavedFor] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !date) return;
    setBusy(true);
    try {
      await createItem({
        type: "event",
        title: trimmed,
        status: "open",
        sourceText: trimmed,
        date,
        startTime: startTime || undefined,
        endTime: endTime || undefined,
      });
    } finally {
      setBusy(false);
    }
    if (date === today) {
      onClose();
      return;
    }
    setSavedFor(date);
    setTitle("");
    setStartTime("");
    setEndTime("");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 py-4">
      <input
        autoFocus
        type="text"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          setSavedFor(null);
        }}
        placeholder="Event name"
        aria-label="Event name"
        className="field"
      />
      <div className="flex flex-wrap gap-3">
        <div className="min-w-[9rem] flex-1">
          <label htmlFor={`${ids}-date`} className="label">Date</label>
          <input
            id={`${ids}-date`}
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="field"
          />
        </div>
        <div className="min-w-[7rem] flex-1">
          <label htmlFor={`${ids}-start`} className="label">Start (optional)</label>
          <input
            id={`${ids}-start`}
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="field"
          />
        </div>
        <div className="min-w-[7rem] flex-1">
          <label htmlFor={`${ids}-end`} className="label">End (optional)</label>
          <input
            id={`${ids}-end`}
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="field"
          />
        </div>
      </div>
      {savedFor && (
        <p className="text-sm font-semibold text-teal">
          Saved for {formatDate(savedFor)}. It will show here on that day.
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">
          {savedFor ? "Close" : "Cancel"}
        </button>
        <button
          type="submit"
          disabled={!title.trim() || !date || busy}
          className="btn btn-primary btn-sm"
        >
          <Plus size={13} />
          Add event
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Routine — opened from the "Routines today" section
// ---------------------------------------------------------------------------
export function AddRoutineForm({ onClose }: { onClose: () => void }) {
  const ids = useId();
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    setBusy(true);
    try {
      await createItem({
        type: "routine",
        title: trimmed,
        status: "open",
        sourceText: trimmed,
        recurrence: "daily",
        time: time || undefined,
      });
    } finally {
      setBusy(false);
    }
    onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 py-4">
      <div className="flex flex-wrap gap-3">
        <div className="min-w-[12rem] flex-[2_1_0%]">
          <label htmlFor={`${ids}-title`} className="label">Every day</label>
          <input
            id={`${ids}-title`}
            autoFocus
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Read for 20 minutes"
            className="field"
          />
        </div>
        <div className="min-w-[7rem] flex-1">
          <label htmlFor={`${ids}-time`} className="label">Time (optional)</label>
          <input
            id={`${ids}-time`}
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="field"
          />
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">
          Cancel
        </button>
        <button
          type="submit"
          disabled={!title.trim() || busy}
          className="btn btn-primary btn-sm"
        >
          <Plus size={13} />
          Add routine
        </button>
      </div>
    </form>
  );
}
