"use client";

import { useState, useCallback, useRef } from "react";
import { Trash2, Pencil, Check, X, Plus } from "lucide-react";
import { useReminders } from "@/db/hooks";
import {
  addReminder,
  updateReminder,
  deleteReminder,
} from "@/db/repositories/reminders";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import type { Reminder } from "@/lib/schemas";

// ---------------------------------------------------------------------------
// Individual reminder row
// ---------------------------------------------------------------------------
function ReminderRow({ reminder }: { reminder: Reminder }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(reminder.text);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = useCallback(async () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    await updateReminder(reminder.id, trimmed);
    setEditing(false);
  }, [reminder.id, draft]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") handleSave();
      if (e.key === "Escape") {
        setDraft(reminder.text);
        setEditing(false);
      }
    },
    [handleSave, reminder.text]
  );

  const handleDelete = useCallback(async () => {
    await deleteReminder(reminder.id);
  }, [reminder.id]);

  return (
    <div className="group flex items-center gap-3 py-3.5">
      {/* Bullet */}
      <span
        className="mt-0.5 size-2 shrink-0 rounded-full border-2 border-teal bg-teal/30"
        aria-hidden="true"
      />

      {/* Text / edit */}
      <div className="min-w-0 flex-1">
        {editing ? (
          <div className="flex items-center gap-1.5">
            <input
              autoFocus
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              className="field field-sm flex-1"
            />
            <button onClick={handleSave} className="icon-btn icon-btn-success">
              <Check size={14} strokeWidth={2.5} />
            </button>
            <button
              onClick={() => {
                setDraft(reminder.text);
                setEditing(false);
              }}
              className="icon-btn"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <span className="block text-sm leading-snug text-ink">
            {reminder.text}
          </span>
        )}
      </div>

      {/* Actions */}
      {!editing && (
        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
          <button
            onClick={() => setEditing(true)}
            className="icon-btn"
            title="Edit"
          >
            <Pencil size={13} />
          </button>
          {confirmDelete ? (
            <div className="flex items-center gap-1">
              <button onClick={handleDelete} className="btn btn-danger btn-sm">
                Delete
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="btn btn-secondary btn-sm"
              >
                No
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="icon-btn icon-btn-danger"
              title="Delete"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function RemindersPage() {
  const reminders = useReminders();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const canSubmit = text.trim().length > 0;

  const handleAdd = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!canSubmit) return;
      setBusy(true);
      try {
        await addReminder(text.trim());
        setText("");
        inputRef.current?.focus();
      } finally {
        setBusy(false);
      }
    },
    [text, canSubmit]
  );

  return (
    <div>
      <PageHeader
        title="Reminders"
        eyebrow="Self-care"
        subtitle="Private reminders for yourself — only visible in your browser."
      />

      {/* Add form */}
      <form onSubmit={handleAdd} className="mb-10 flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a reminder…"
          className="field flex-1"
        />
        <button
          type="submit"
          disabled={!canSubmit || busy}
          className="btn btn-primary shrink-0"
        >
          <Plus size={15} />
          Add
        </button>
      </form>

      {/* List */}
      {reminders.length === 0 ? (
        <EmptyState message="No reminders yet — add one above." />
      ) : (
        <div className="card pop-teal px-5 py-1">
          <div className="rows">
            {reminders.map((r) => (
              <ReminderRow key={r.id} reminder={r} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
