"use client";

import { useState, useCallback } from "react";
import { ChevronDown, Check } from "lucide-react";
import { ItemRow } from "./ItemRow";
import { AddTaskForm } from "./AddForms";
import type { Item } from "@/lib/schemas";
import type { TodoGroup } from "@/lib/today";
import { setItemStatus, updateItem } from "@/db/repositories/items";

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

// Custom drag type, so text dragged into the add form isn't treated as a task.
const DRAG_TYPE = "application/x-aporia-item";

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
      e.dataTransfer.setData(DRAG_TYPE, item.id);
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
// Drop target — moves a dragged row to `targetStatus`
// ---------------------------------------------------------------------------
function useDropTarget(targetStatus: BoardStatus) {
  const [dragOver, setDragOver] = useState(false);

  const dropHandlers = {
    onDragOver: (e: React.DragEvent<HTMLElement>) => {
      if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
      e.preventDefault();
      setDragOver(true);
    },
    onDragLeave: (e: React.DragEvent<HTMLElement>) => {
      // Only clear when leaving the section itself, not child elements
      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
        setDragOver(false);
      }
    },
    onDrop: (e: React.DragEvent<HTMLElement>) => {
      const id = e.dataTransfer.getData(DRAG_TYPE);
      if (!id) return;
      e.preventDefault();
      setDragOver(false);
      setItemStatus(id, targetStatus);
    },
  };

  return { dragOver, dropHandlers };
}

// ---------------------------------------------------------------------------
// Drop section (In progress / Done today)
// ---------------------------------------------------------------------------
function DropSection({
  targetStatus,
  title,
  tone,
  children,
  empty,
  alwaysShow = false,
}: {
  targetStatus: BoardStatus;
  title: string;
  tone: "teal" | "olive";
  children: React.ReactNode;
  empty: boolean;
  alwaysShow?: boolean;
}) {
  const { dragOver, dropHandlers } = useDropTarget(targetStatus);

  if (!alwaysShow && empty) return null;

  const toneVar: Record<typeof tone, string> = {
    teal: "var(--teal)",
    olive: "var(--olive)",
  };

  return (
    <div className="mb-10" {...dropHandlers}>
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
// Waiting on a condition — collapsed at the bottom of the To do card
// ---------------------------------------------------------------------------
function WaitingGroup({ items }: { items: Item[] }) {
  async function resolveCondition(item: Item, status: "active" | "dismissed") {
    if (!item.condition) return;
    await updateItem(item.id, { condition: { ...item.condition, status } });
  }

  return (
    <details className="group mt-6 border-t-[1.5px] border-dashed border-line pt-4">
      <summary className="eyebrow flex cursor-pointer select-none items-center gap-2 py-1 transition-colors hover:text-ink">
        <ChevronDown
          size={14}
          className="transition-transform group-open:rotate-180"
        />
        Waiting on a condition
        <span className="font-mono text-faint">{items.length}</span>
      </summary>
      <div className="mt-2 divide-y-[1.5px] divide-dashed divide-line">
        {items.map((item) => (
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
                onClick={() => resolveCondition(item, "active")}
                className="btn btn-primary btn-sm"
              >
                Activate
              </button>
              <button
                onClick={() => resolveCondition(item, "dismissed")}
                className="btn btn-ghost btn-sm"
              >
                Dismiss
              </button>
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

// ---------------------------------------------------------------------------
// To do card — add form + every open task, grouped by date
// ---------------------------------------------------------------------------
function TodoCard({
  groups,
  waiting,
  use12h,
  onEdit,
}: {
  groups: TodoGroup[];
  waiting: Item[];
  use12h: boolean;
  onEdit: (item: Item) => void;
}) {
  const { dragOver, dropHandlers } = useDropTarget("open");

  return (
    <section
      {...dropHandlers}
      className={[
        "card pop-mustard mb-10 p-6 sm:p-7",
        dragOver ? "outline-2 outline-offset-4 outline-dashed outline-mustard" : "",
      ].join(" ")}
    >
      <h2 className="font-display text-2xl font-bold text-ink">To do</h2>
      <p className="mb-5 mt-1 text-sm text-muted">
        Everything on your list, soonest first.
      </p>

      <AddTaskForm />

      <div className="mt-6 space-y-6">
        {groups.length === 0 ? (
          <p className="text-sm italic text-faint">Nothing to do. Add a task above.</p>
        ) : (
          groups.map((group) => (
            <div key={group.key}>
              <h3
                className={[
                  "eyebrow flex items-center gap-2",
                  group.key === "overdue" ? "text-rust" : "",
                ].join(" ")}
              >
                {group.label}
                <span className="font-mono text-faint">{group.items.length}</span>
              </h3>
              <div className="divide-y-[1.5px] divide-dashed divide-line">
                {group.items.map((item) => (
                  <TaskBoardRow
                    key={item.id}
                    item={item}
                    use12h={use12h}
                    onEdit={onEdit}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {waiting.length > 0 && <WaitingGroup items={waiting} />}
    </section>
  );
}

// ---------------------------------------------------------------------------
// TaskBoard
// ---------------------------------------------------------------------------
export interface TaskBoardProps {
  todo: TodoGroup[];
  waiting: Item[];
  inProgress: Item[];
  doneToday: Item[];
  use12h: boolean;
  onEdit: (item: Item) => void;
}

export function TaskBoard({
  todo,
  waiting,
  inProgress,
  doneToday,
  use12h,
  onEdit,
}: TaskBoardProps) {
  return (
    <div>
      <TodoCard groups={todo} waiting={waiting} use12h={use12h} onEdit={onEdit} />

      {/* In progress */}
      <DropSection
        targetStatus="in_progress"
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
    </div>
  );
}
