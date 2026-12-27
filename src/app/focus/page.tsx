"use client";

import { useState, useCallback } from "react";
import { format } from "date-fns";
import { ChevronLeft, ChevronRight, Trash2, Pencil, Check, X } from "lucide-react";
import { useFinishedFocusSessions, useSettings } from "@/db/hooks";
import { deleteSession, renameSession } from "@/db/repositories/focus";
import {
  filterSessions,
  totalMs,
  formatTotal,
  formatDuration,
  periodLabel,
  shiftAnchor,
  groupByDay,
  type Period,
} from "@/lib/focus";
import { formatTime } from "@/lib/time";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { Atom, Starburst } from "@/components/retro/shapes";

const DAY_TONES = ["teal", "rust", "olive", "mustard", "tan"] as const;

const PERIODS: { key: Period; label: string }[] = [
  { key: "all", label: "All time" },
  { key: "year", label: "Year" },
  { key: "month", label: "Month" },
  { key: "week", label: "Week" },
  { key: "day", label: "Day" },
];

// ---------------------------------------------------------------------------
// Inline rename row
// ---------------------------------------------------------------------------
function SessionRow({
  session,
  use12h,
}: {
  session: import("@/lib/schemas").FocusSession;
  use12h: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(session.title);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const startTime = session.startedAt
    ? format(new Date(session.startedAt), "HH:mm")
    : null;
  const endTime = session.finishedAt
    ? format(new Date(session.finishedAt), "HH:mm")
    : null;

  const handleSave = useCallback(async () => {
    await renameSession(session.id, draft);
    setEditing(false);
  }, [session.id, draft]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") handleSave();
      if (e.key === "Escape") {
        setDraft(session.title);
        setEditing(false);
      }
    },
    [handleSave, session.title]
  );

  const handleDelete = useCallback(async () => {
    await deleteSession(session.id);
  }, [session.id]);

  return (
    <div className="group flex items-center gap-3 py-3">
      {/* Title */}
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
            <button
              onClick={handleSave}
              className="icon-btn icon-btn-success"
            >
              <Check size={14} strokeWidth={2.5} />
            </button>
            <button
              onClick={() => {
                setDraft(session.title);
                setEditing(false);
              }}
              className="icon-btn"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <span className="block truncate text-[0.95rem] text-ink">{session.title}</span>
        )}
        {startTime && endTime && (
          <span className="mt-0.5 block font-mono text-[0.7rem] text-muted sm:hidden">
            {formatTime(startTime, use12h)} – {formatTime(endTime, use12h)}
          </span>
        )}
      </div>

      {/* Times */}
      {startTime && endTime && (
        <span className="hidden shrink-0 whitespace-nowrap font-mono text-[0.7rem] text-muted sm:inline">
          {formatTime(startTime, use12h)} – {formatTime(endTime, use12h)}
        </span>
      )}

      {/* Duration */}
      <span className="w-16 shrink-0 whitespace-nowrap text-right font-mono text-xs font-bold text-ink">
        {formatDuration(session.durationMs ?? 0)}
      </span>

      {/* Actions */}
      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
        {!editing && (
          <button
            onClick={() => setEditing(true)}
            className="icon-btn"
            title="Rename"
          >
            <Pencil size={13} />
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
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function FocusPage() {
  const allSessions = useFinishedFocusSessions();
  const settings = useSettings();
  const [period, setPeriod] = useState<Period>("week");
  const [anchor, setAnchor] = useState(() => new Date());

  const filtered = filterSessions(allSessions, period, anchor);
  const grandTotal = totalMs(filtered);
  const groups = groupByDay(filtered);
  const isNarrowing = period !== "all";

  const handlePrev = () => setAnchor((a) => shiftAnchor(period, a, -1));
  const handleNext = () => setAnchor((a) => shiftAnchor(period, a, 1));
  const handleToday = () => setAnchor(new Date());

  return (
    <div>
      <PageHeader
        title="Focus history"
        eyebrow="Time well spent"
        subtitle="Finished focus sessions and totals."
      />

      {/* Period filter */}
      <div className="card pop-mustard relative mb-10 overflow-hidden p-5">
        <Atom
          aria-hidden="true"
          className="decor pointer-events-none absolute -bottom-8 -right-6 w-40 text-teal opacity-20"
        />

        {/* Segmented control */}
        <div className="relative mb-4 flex gap-1 rounded-full border-2 border-outline bg-sunk p-1">
          {PERIODS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => {
                setPeriod(key);
                setAnchor(new Date());
              }}
              className={[
                "flex-1 rounded-full py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] transition-colors sm:text-[0.68rem]",
                period === key
                  ? "bg-ink text-paper"
                  : "text-muted hover:bg-mustard/25 hover:text-ink",
              ].join(" ")}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Navigation row */}
        {isNarrowing && (
          <div className="relative flex items-center justify-between">
            <button
              onClick={handlePrev}
              className="icon-btn"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="flex items-center gap-3">
              <span className="font-display text-lg font-bold text-ink">
                {periodLabel(period, anchor)}
              </span>
              <button
                onClick={handleToday}
                className="btn btn-ghost btn-sm"
              >
                Today
              </button>
            </div>
            <button
              onClick={handleNext}
              className="icon-btn"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}

        {/* Grand total */}
        <div className="relative mt-5 flex items-end gap-3">
          <Starburst size={30} rays={8} className="decor mb-2 text-rust" />
          <span className="font-display text-5xl font-black sm:text-6xl leading-none tracking-tight text-ink tabular-nums">
            {formatTotal(grandTotal)}
          </span>
          <span className="eyebrow mb-1.5">
            {filtered.length === 1
              ? "1 session"
              : `${filtered.length} sessions`}
          </span>
        </div>
      </div>

      {/* Session list */}
      {groups.length === 0 ? (
        <EmptyState
          message={`No finished sessions${period !== "all" ? " in this period" : ""}.`}
        />
      ) : (
        <div className="space-y-7">
          {groups.map(({ dateKey, sessions }, i) => {
            const dayTotal = totalMs(sessions);
            const displayDate = format(new Date(dateKey + "T00:00:00"), "EEE, MMM d");
            const tone = DAY_TONES[i % DAY_TONES.length];

            return (
              <div
                key={dateKey}
                className={`card pop-${tone} overflow-hidden`}
              >
                {/* Day header */}
                <div
                  className="card-tint flex items-center justify-between border-b-2 border-outline px-5 py-3"
                  style={{ "--tint": `var(--${tone})` } as React.CSSProperties}
                >
                  <span className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-ink">
                    {displayDate}
                  </span>
                  <span className="font-mono text-sm font-bold text-ink tabular-nums">
                    {formatTotal(dayTotal)}
                  </span>
                </div>

                {/* Rows */}
                <div className="rows px-5">
                  {sessions.map((s) => (
                    <SessionRow key={s.id} session={s} use12h={settings.use12h} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
