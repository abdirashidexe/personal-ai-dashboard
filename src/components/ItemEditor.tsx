"use client";

// No local state needed in ItemEditor — controlled by parent
import type { DraftItem, Category, ItemType } from "@/lib/schemas";
import { CategorySchema, ItemTypeSchema } from "@/lib/schemas";

interface ItemEditorProps {
  draft: DraftItem;
  onChange: (updated: DraftItem) => void;
}

const TYPE_LABELS: Record<ItemType, string> = {
  task: "Task",
  event: "Event",
  routine: "Routine",
  project: "Project",
  list_item: "List item",
};

const CATEGORY_LABELS: Record<Category, string> = {
  home: "Home",
  shopping: "Shopping",
  errands: "Errands",
  study: "Study",
  religious: "Religious",
  personal: "Personal",
  work: "Work",
  finance: "Finance",
  other: "Other",
};

export function ItemEditor({ draft, onChange }: ItemEditorProps) {
  function update(patch: Partial<DraftItem>) {
    onChange({ ...draft, ...patch });
  }

  return (
    <div className="space-y-4">
      {/* Title */}
      <div>
        <label className="label">Title</label>
        <input
          type="text"
          value={draft.title}
          onChange={(e) => update({ title: e.target.value })}
          className="field"
        />
      </div>

      {/* Type + Category row */}
      <div className="flex gap-3">
        <div className="flex-1">
          <label className="label">Type</label>
          <select
            value={draft.type}
            onChange={(e) => update({ type: e.target.value as ItemType })}
            className="field"
          >
            {ItemTypeSchema.options.map((t) => (
              <option key={t} value={t}>
                {TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="label">Category</label>
          <select
            value={draft.category ?? ""}
            onChange={(e) =>
              update({ category: (e.target.value as Category) || undefined })
            }
            className="field"
          >
            <option value="">— none —</option>
            {CategorySchema.options.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Date + Time (event/task) */}
      {(draft.type === "task" || draft.type === "event") && (
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="label">
              {draft.type === "event" ? "Date" : "Due date"}
            </label>
            <input
              type="date"
              value={draft.type === "event" ? (draft.date ?? "") : (draft.dueDate ?? "")}
              onChange={(e) =>
                update(
                  draft.type === "event"
                    ? { date: e.target.value || undefined }
                    : { dueDate: e.target.value || undefined }
                )
              }
              className="field"
            />
          </div>
          {draft.type === "event" && (
            <>
              <div className="flex-1">
                <label className="label">Start time</label>
                <input
                  type="time"
                  value={draft.startTime ?? ""}
                  onChange={(e) => update({ startTime: e.target.value || undefined })}
                  className="field"
                />
              </div>
              <div className="flex-1">
                <label className="label">End time</label>
                <input
                  type="time"
                  value={draft.endTime ?? ""}
                  onChange={(e) =>
                    update({ endTime: e.target.value || null })
                  }
                  className="field"
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* Duration */}
      {(draft.type === "task" || draft.type === "event" || draft.type === "routine") && (
        <div>
          <label className="label">Duration (minutes)</label>
          <input
            type="number"
            min={0}
            value={draft.durationMin ?? ""}
            onChange={(e) =>
              update({ durationMin: e.target.value ? parseInt(e.target.value, 10) : undefined })
            }
            placeholder="Leave blank if unknown"
            className="field"
          />
        </div>
      )}

      {/* Routine time */}
      {draft.type === "routine" && (
        <div>
          <label className="label">Time of day</label>
          <input
            type="time"
            value={draft.time ?? ""}
            onChange={(e) => update({ time: e.target.value || undefined })}
            className="field"
          />
        </div>
      )}

      {/* List name */}
      {draft.type === "list_item" && (
        <div>
          <label className="label">List name</label>
          <input
            type="text"
            value={draft.listName ?? ""}
            onChange={(e) => update({ listName: e.target.value || undefined })}
            className="field"
          />
        </div>
      )}

      {/* Condition */}
      {draft.type === "task" && (
        <div>
          <label className="label">Condition (optional)</label>
          <input
            type="text"
            value={draft.condition?.text ?? ""}
            onChange={(e) => {
              const text = e.target.value;
              update({
                condition: text
                  ? { text, status: draft.condition?.status ?? "unresolved" }
                  : undefined,
              });
            }}
            placeholder='e.g. "gym is open"'
            className="field"
          />
        </div>
      )}

      {/* Dependency */}
      {draft.type === "task" && (
        <div>
          <label className="label">Dependency (optional)</label>
          <input
            type="text"
            value={draft.dependency?.text ?? ""}
            onChange={(e) => {
              const text = e.target.value;
              update({
                dependency: text ? { text } : undefined,
              });
            }}
            placeholder='e.g. "after class"'
            className="field"
          />
        </div>
      )}
    </div>
  );
}
