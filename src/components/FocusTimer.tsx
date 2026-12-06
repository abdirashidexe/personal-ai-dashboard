"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Timer, Play, Pause, Check, X, StopCircle } from "lucide-react";
import { useActiveFocusSession } from "@/db/hooks";
import {
  startSession,
  pauseSession,
  resumeSession,
  finishSession,
  cancelSession,
} from "@/db/repositories/focus";
import { elapsedMs, formatDuration } from "@/lib/focus";

// ---------------------------------------------------------------------------
// Live tick hook — only ticks while the stopwatch is running
// ---------------------------------------------------------------------------
function useTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

// ---------------------------------------------------------------------------
// FocusTimer
// ---------------------------------------------------------------------------
export function FocusTimer() {
  const session = useActiveFocusSession();
  const isRunning = session?.status === "running";

  const now = useTick(isRunning);

  // Popover state (new session form)
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Focus input when popover opens
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Close popover on outside click
  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // confirmCancel is only meaningful while there is an active session
  const showConfirmCancel = confirmCancel && session != null;

  // Update browser tab title while running
  const originalTitle = useRef<string | null>(null);
  useEffect(() => {
    if (!session) {
      if (originalTitle.current !== null) {
        document.title = originalTitle.current;
        originalTitle.current = null;
      }
      return;
    }
    if (originalTitle.current === null) {
      originalTitle.current = document.title;
    }
    const elapsed = formatDuration(elapsedMs(session, new Date(now)));
    document.title = `${elapsed} — ${session.title}`;
  }, [session, now]);

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------
  const handleStart = useCallback(async () => {
    await startSession(title);
    setTitle("");
    setOpen(false);
  }, [title]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") handleStart();
      if (e.key === "Escape") {
        setOpen(false);
        setTitle("");
      }
    },
    [handleStart]
  );

  const handlePauseResume = useCallback(async () => {
    if (!session) return;
    if (session.status === "running") {
      await pauseSession(session.id);
    } else {
      await resumeSession(session.id);
    }
  }, [session]);

  const handleFinish = useCallback(async () => {
    if (!session) return;
    await finishSession(session.id);
  }, [session]);

  const handleCancelClick = useCallback(() => {
    setConfirmCancel(true);
  }, []);

  const handleCancelConfirm = useCallback(async () => {
    if (!session) return;
    await cancelSession(session.id);
    setConfirmCancel(false);
  }, [session]);

  const handleCancelDismiss = useCallback(() => {
    setConfirmCancel(false);
  }, []);

  // ---------------------------------------------------------------------------
  // Render — active session pill
  // ---------------------------------------------------------------------------
  if (session) {
    const elapsed = formatDuration(elapsedMs(session, new Date(now)));
    const paused = session.status === "paused";

    return (
      <div className="flex min-w-0 items-center gap-1">
        {/* Title + time */}
        <div
          className={[
            "flex min-w-0 items-center gap-2 rounded-full border-2 border-outline py-1 pl-2.5 pr-3 text-sm font-semibold transition-colors",
            paused
              ? "bg-sunk text-muted"
              : "bg-mustard text-on-mustard shadow-[2px_2px_0_0_var(--rust)]",
          ].join(" ")}
        >
          {paused ? (
            <Timer size={13} className="shrink-0" />
          ) : (
            <span
              role="img"
              aria-label="Running"
              className="animate-on-air size-2.5 shrink-0 rounded-full border-[1.5px] border-on-mustard bg-rust"
            />
          )}
          <span className="hidden max-w-[120px] truncate sm:block">{session.title}</span>
          <span className="font-mono tabular-nums">{elapsed}</span>
          {paused && (
            <span className="text-[0.62rem] font-semibold uppercase tracking-[0.16em]">paused</span>
          )}
        </div>

        {/* Pause / Resume */}
        <button
          onClick={handlePauseResume}
          title={paused ? "Resume" : "Pause"}
          className="icon-btn"
        >
          {paused ? <Play size={14} /> : <Pause size={14} />}
        </button>

        {/* Finish */}
        <button
          onClick={handleFinish}
          title="Finish session"
          className="icon-btn icon-btn-success"
        >
          <Check size={15} strokeWidth={2.5} />
        </button>

        {/* Cancel */}
        {showConfirmCancel ? (
          <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
            <span>Discard?</span>
            <button
              onClick={handleCancelConfirm}
              className="btn btn-danger btn-sm"
            >
              Yes
            </button>
            <button
              onClick={handleCancelDismiss}
              className="btn btn-secondary btn-sm"
            >
              No
            </button>
          </div>
        ) : (
          <button
            onClick={handleCancelClick}
            title="Cancel session"
            className="icon-btn icon-btn-danger"
          >
            <X size={14} />
          </button>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // Render — no active session
  // ---------------------------------------------------------------------------
  return (
    <div className="relative" ref={popoverRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        title="Start a focus session"
        className={[
          "btn btn-sm",
          open ? "btn-mustard" : "btn-secondary",
        ].join(" ")}
      >
        <StopCircle size={13} />
        <span className="hidden sm:inline">Focus</span>
      </button>

      {open && (
        <div className="card pop-mustard absolute left-1/2 top-full z-50 mt-3 w-72 -translate-x-1/2 p-4">
          <p className="eyebrow mb-2">
            New focus session
          </p>
          <input
            ref={inputRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="What are you working on?"
            className="field mb-3"
          />
          <button
            onClick={handleStart}
            className="btn btn-accent w-full"
          >
            <Play size={13} />
            Start
          </button>
        </div>
      )}
    </div>
  );
}
