"use client";

import { useState, useCallback } from "react";
import { ChevronDown, Check } from "lucide-react";
import { ItemRow } from "./ItemRow";
import type { Item } from "@/lib/schemas";
import { setItemStatus } from "@/db/repositories/items";

// ---------------------------------------------------------------------------
// Status types
// ---------------------------------------------------------------------------
type BoardStatus = "open" | "in_progress" | "done";

const STATUS_LABELS: Record<BoardStatus, string> = {
  open: "To do",
  in_progress: "In progress",
  done: "Done",
};

const STATUS_TONES: Record<BoardStatus, string> = {
  open: "var(--mustard)",
  in_progress: "var(--teal)",
  done: "var(--olive)",
};

// ---------------------------------------------------------------------------
// Status pill — mobile-friendly tap fallback for changing status
// ---------------------------------------------------------------------------
function StatusPill({ item }: { item: Item }) {
  const [open, setOpen] = useState(false);
  const status = item.status as BoardStatus;

  const handleSelect = useCallback(
    async (s: BoardStatus) => {
      await setItemStatus(item.id, s);
      setOpen(false);
    },
    [item.id]
  );

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="chip flex items-center gap-1 cursor-pointer"
        style={{ "--tone": STATUS_TONES[status] } as React.CSSProperties}
        aria-expanded={open}
        aria-label="Change status"
      >
        <span className="font-semibold">{STATUS_LABELS[status]}</span>
        <ChevronDown
          size={9}
          className={`flex-shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute right-0 top-full z-20 mt-1.5 min-w-[11rem] overflow-hidden rounded-2xl border-2 border-outline bg-card shadow-[3px_3px_0_0_var(--rust)]">
            {(["open", "in_progress", "done"] as BoardStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => handleSelect(s)}
                className={[
                  "flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs transition-colors hover:bg-mustard/20",
                  s === status ? "font-bold text-ink" : "text-muted",
                ].join(" ")}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: STATUS_TONES[s] }}
                />
                {STATUS_LABELS[s]}
                {s === status && <Check size={11} className="ml-auto text-teal" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Draggable row
// ---------------------------------------------------------------------------
function TaskBoardRow({
  item,
  use12h,
  onEdit,
  showComplete = true,
}: {
  item: Item;
  use12h: boolean;
  onEdit: (item: Item) => void;
  showComplete?: boolean;
}) {
  const handleDragStart = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.dataTransfer.setData("text/plain", item.id);
      e.dataTransfer.effectAllowed = "move";
    },
    [item.id]
  );

  return (
    <div
      draggable
      onDragStart={handleDragStart}
      className="cursor-grab active:cursor-grabbing"
    >
      <ItemRow
        item={item}
        use12h={use12h}
        onEdit={onEdit}
        showComplete={showComplete}
        extraActions={<StatusPill item={item} />}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Drop section
// ---------------------------------------------------------------------------
function DropSection({
  targetStatus,
  onDrop,
  title,
  tone,
  children,
  empty,
  alwaysShow = false,
}: {
  targetStatus: BoardStatus;
  onDrop: (itemId: string, to: BoardStatus) => void;
  title: string;
  tone: "rust" | "mustard" | "teal" | "olive";
  children: React.ReactNode;
  empty: boolean;
  alwaysShow?: boolean;
}) {
  const [dragOver, setDragOver] = useState(false);

  if (!alwaysShow && empty) return null;

  const toneVar: Record<typeof tone, string> = {
    rust: "var(--rust)",
    mustard: "var(--mustard)",
    teal: "var(--teal)",
    olive: "var(--olive)",
  };

  return (
    <div
      className="mb-10"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        // Only clear when leaving the section itself, not child elements
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragOver(false);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const id = e.dataTransfer.getData("text/plain");
        if (id) onDrop(id, targetStatus);
      }}
    >
      {/* Section header */}
      <div className="mb-4 flex items-center gap-2">
        <span
          className="size-2.5 rounded-full border-2 border-outline flex-shrink-0"
          style={{ background: toneVar[tone] }}
        />
        <h2 className="eyebrow">{title}</h2>
      </div>

      {/* Drop target highlight */}
      <div
        className={[
          "min-h-[3rem] rounded-2xl transition-colors",
          dragOver
            ? "ring-2 ring-offset-1 bg-mustard/10"
            : "",
        ].join(" ")}
        style={dragOver ? { "--tw-ring-color": toneVar[tone] } as React.CSSProperties : {}}
      >
        {empty ? (
          <p className="px-2 py-3 text-sm text-faint italic">Drop here</p>
        ) : (
          <div className={`divide-y-[1.5px] divide-dashed divide-line ${dragOver ? "px-2" : ""}`}>
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// TaskBoard
// ---------------------------------------------------------------------------
export interface TaskBoardProps {
  priorities: Item[];
  todo: Item[];
  inProgress: Item[];
  doneToday: Item[];
  futureCount: number;
  use12h: boolean;
  onEdit: (item: Item) => void;
}

export function TaskBoard({
  priorities,
  todo,
  inProgress,
  doneToday,
  futureCount,
  use12h,
  onEdit,
}: TaskBoardProps) {
  const handleDrop = useCallback(async (itemId: string, to: BoardStatus) => {
    await setItemStatus(itemId, to);
  }, []);

  return (
    <div>
      {/* Priorities */}
      <DropSection
        targetStatus="open"
        onDrop={handleDrop}
        title="Priorities"
        tone="rust"
        empty={priorities.length === 0}
      >
        {priorities.map((item) => (
          <TaskBoardRow
            key={item.id}
            item={item}
            use12h={use12h}
            onEdit={onEdit}
          />
        ))}
      </DropSection>

      {/* To do */}
      <DropSection
        targetStatus="open"
        onDrop={handleDrop}
        title="To do"
        tone="mustard"
        empty={todo.length === 0}
        alwaysShow
      >
        {todo.map((item) => (
          <TaskBoardRow
            key={item.id}
            item={item}
            use12h={use12h}
            onEdit={onEdit}
          />
        ))}
      </DropSection>

      {/* In progress */}
      <DropSection
        targetStatus="in_progress"
        onDrop={handleDrop}
        title="In progress"
        tone="teal"
        empty={inProgress.length === 0}
        alwaysShow
      >
        {inProgress.map((item) => (
          <TaskBoardRow
            key={item.id}
            item={item}
            use12h={use12h}
            onEdit={onEdit}
          />
        ))}
      </DropSection>

      {/* Done today */}
      <DropSection
        targetStatus="done"
        onDrop={handleDrop}
        title="Done today"
        tone="olive"
        empty={doneToday.length === 0}
      >
        {doneToday.map((item) => (
          <TaskBoardRow
            key={item.id}
            item={item}
            use12h={use12h}
            onEdit={onEdit}
            showComplete={false}
          />
        ))}
      </DropSection>

      {/* Footnote for future-dated tasks */}
      {futureCount > 0 && (
        <p className="mb-6 text-xs text-faint">
          * {futureCount} task{futureCount !== 1 ? "s" : ""} scheduled for a future day —{" "}
          {"they'll"} appear here on their day. See them all in Inbox.
        </p>
      )}
    </div>
  );
}
