"use client";

import { useState } from "react";
import { Check, Calendar, Trash2, Clock, Edit2, X } from "lucide-react";
import type { Category, Item } from "@/lib/schemas";
import { markDone, deleteItem, postponeItem } from "@/db/repositories/items";
import { PostponeMenu } from "./PostponeMenu";
import { formatDate, formatTime } from "@/lib/time";

const CATEGORY_TONE: Record<Category, string> = {
  home: "var(--teal)",
  shopping: "var(--mustard)",
  errands: "var(--rust)",
  study: "var(--olive)",
  religious: "var(--tan)",
  personal: "var(--teal)",
  work: "var(--olive)",
  finance: "var(--mustard)",
  other: "var(--faint)",
};

interface ItemRowProps {
  item: Item;
  use12h?: boolean;
  showComplete?: boolean;
  onEdit?: (item: Item) => void;
  extraActions?: React.ReactNode;
}

export function ItemRow({
  item,
  use12h = true,
  showComplete = true,
  onEdit,
  extraActions,
}: ItemRowProps) {
  const [showPostpone, setShowPostpone] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleComplete() {
    await markDone(item.id);
  }

  async function handlePostpone(dueDate: string | undefined) {
    await postponeItem(item.id, dueDate);
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    await deleteItem(item.id);
  }

  const isTask = item.type === "task";
  const isEvent = item.type === "event";
  const isRoutine = item.type === "routine";

  const dateLabel =
    isEvent
      ? item.date
        ? formatDate(item.date) + (item.startTime ? " · " + formatTime(item.startTime, use12h) : "")
        : ""
      : item.dueDate
      ? formatDate(item.dueDate)
      : "";

  const categoryBadge = item.category ? (
    <span className="chip" style={{ "--tone": CATEGORY_TONE[item.category] } as React.CSSProperties}>
      {item.category}
    </span>
  ) : null;

  return (
    <div className="group flex items-start gap-3 py-3.5">
      {/* Complete button */}
      {showComplete && (
        <button
          onClick={handleComplete}
          className="mt-px grid size-[22px] flex-shrink-0 place-items-center rounded-full border-2 border-outline bg-card transition-colors hover:bg-mustard"
          title="Mark done"
        >
          <Check size={12} strokeWidth={3} className="text-on-mustard opacity-0 transition-opacity group-hover:opacity-100" />
        </button>
      )}

      {/* Content */}
      <div className="min-w-0 flex-1">
        <p className={[
          "text-[0.95rem] leading-snug",
          item.status === "done" ? "text-faint line-through" : "text-ink",
        ].join(" ")}>
          {item.title}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {dateLabel && (
            <span className="flex items-center gap-1 font-mono text-[0.7rem] text-muted">
              <Clock size={10} />
              {dateLabel}
            </span>
          )}
          {categoryBadge}
          {item.condition && (
            <span className="chip" style={{ "--tone": "var(--rust)" } as React.CSSProperties}>
              if {item.condition.text}
            </span>
          )}
          {item.dependency && (
            <span className="text-xs italic text-muted">
              after {item.dependency.text}
            </span>
          )}
          {isRoutine && (
            <span className="chip" style={{ "--tone": "var(--olive)" } as React.CSSProperties}>daily</span>
          )}
        </div>
      </div>

      {/* Actions */}
      <div className="relative flex flex-shrink-0 items-center gap-0.5">
        {extraActions}
        {isTask && (
          <div className="relative">
            <button
              onClick={() => setShowPostpone(!showPostpone)}
              className="icon-btn"
              title="Postpone"
            >
              <Calendar size={15} />
            </button>
            {showPostpone && (
              <PostponeMenu
                onPostpone={handlePostpone}
                onClose={() => setShowPostpone(false)}
              />
            )}
          </div>
        )}
        {onEdit && (
          <button
            onClick={() => onEdit(item)}
            className="icon-btn"
            title="Edit"
          >
            <Edit2 size={15} />
          </button>
        )}
        {confirmDelete ? (
          <div className="flex items-center gap-1">
            <button
              onClick={handleDelete}
              className="btn btn-danger btn-sm"
            >
              Delete
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="icon-btn"
              title="Keep"
            >
              <X size={13} />
            </button>
          </div>
        ) : (
          <button
            onClick={handleDelete}
            className="icon-btn icon-btn-danger"
            title="Delete"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </div>
  );
}
