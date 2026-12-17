"use client";

import { useState, useCallback } from "react";
import { Trash2, Pencil, Check, X, ChevronDown, ExternalLink, Plus } from "lucide-react";
import { useJobs } from "@/db/hooks";
import { addJob, updateJob, setJobStatus, deleteJob } from "@/db/repositories/jobs";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import {
  type Job,
  type JobStatus,
  JOB_STATUS_LABELS,
} from "@/lib/schemas";

// ---------------------------------------------------------------------------
// Status chip colors
// ---------------------------------------------------------------------------
const STATUS_STYLES: Record<JobStatus, string> = {
  awaiting: "var(--mustard)",
  interviewing: "var(--teal)",
  offer: "var(--olive)",
  accepted: "var(--teal)",
  rejected: "var(--rust)",
};

const ALL_STATUSES = Object.keys(JOB_STATUS_LABELS) as JobStatus[];

// ---------------------------------------------------------------------------
// Status pill with inline dropdown
// ---------------------------------------------------------------------------
function StatusPill({
  status,
  jobId,
}: {
  status: JobStatus;
  jobId: string;
}) {
  const [open, setOpen] = useState(false);

  const handleSelect = useCallback(
    async (s: JobStatus) => {
      await setJobStatus(jobId, s);
      setOpen(false);
    },
    [jobId]
  );

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="chip flex items-center gap-1 cursor-pointer"
        style={{ "--tone": STATUS_STYLES[status] } as React.CSSProperties}
        aria-expanded={open}
        aria-label="Change status"
      >
        {JOB_STATUS_LABELS[status]}
        <ChevronDown size={10} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <>
          {/* backdrop */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute left-0 top-full z-20 mt-1.5 min-w-[13rem] overflow-hidden rounded-2xl border-2 border-outline bg-card shadow-[4px_4px_0_0_var(--rust)]">
            {ALL_STATUSES.map((s) => (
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
                  style={{ background: STATUS_STYLES[s] }}
                />
                {JOB_STATUS_LABELS[s]}
                {s === status && <Check size={12} className="ml-auto text-teal" />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Individual job card
// ---------------------------------------------------------------------------
function JobCard({ job }: { job: Job }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draftNotes, setDraftNotes] = useState(job.notes);
  const [draftDate, setDraftDate] = useState(job.appliedDate ?? "");
  const [draftLink, setDraftLink] = useState(job.link ?? "");
  const [draftStatus, setDraftStatus] = useState<JobStatus>(job.status);

  const handleSave = useCallback(async () => {
    await updateJob(job.id, {
      notes: draftNotes.trim(),
      status: draftStatus,
      appliedDate: draftDate || undefined,
      link: draftLink.trim() || undefined,
    });
    setEditing(false);
  }, [job.id, draftNotes, draftStatus, draftDate, draftLink]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Escape") {
        setDraftNotes(job.notes);
        setDraftDate(job.appliedDate ?? "");
        setDraftLink(job.link ?? "");
        setDraftStatus(job.status);
        setEditing(false);
      }
    },
    [job.notes, job.appliedDate, job.link, job.status]
  );

  const handleDelete = useCallback(async () => {
    await deleteJob(job.id);
  }, [job.id]);

  const safeLink =
    job.link && /^https?:\/\//.test(job.link) ? job.link : null;

  return (
    <div
      className={`card pop-${job.status === "rejected" ? "rust" : job.status === "accepted" ? "teal" : "mustard"} p-5`}
    >
      {editing ? (
        /* ---- Edit mode ---- */
        <div className="space-y-3">
          <div>
            <label className="label">Write-up / notes</label>
            <textarea
              autoFocus
              rows={4}
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              onKeyDown={handleKeyDown}
              className="field"
              placeholder="Job title, company, your thoughts…"
            />
          </div>

          <div>
            <label className="label">Status</label>
            <select
              value={draftStatus}
              onChange={(e) => setDraftStatus(e.target.value as JobStatus)}
              className="field"
            >
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {JOB_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>

          <details open>
            <summary className="eyebrow cursor-pointer select-none hover:text-ink">
              Details (optional)
            </summary>
            <div className="mt-3 space-y-3">
              <div>
                <label className="label">Date applied</label>
                <input
                  type="date"
                  value={draftDate}
                  onChange={(e) => setDraftDate(e.target.value)}
                  className="field"
                />
              </div>
              <div>
                <label className="label">Job posting link</label>
                <input
                  type="url"
                  value={draftLink}
                  onChange={(e) => setDraftLink(e.target.value)}
                  placeholder="https://…"
                  className="field"
                />
              </div>
            </div>
          </details>

          <div className="flex items-center gap-2 pt-1">
            <button onClick={handleSave} className="btn btn-primary btn-sm">
              <Check size={13} strokeWidth={2.5} /> Save
            </button>
            <button
              onClick={() => {
                setDraftNotes(job.notes);
                setDraftDate(job.appliedDate ?? "");
                setDraftLink(job.link ?? "");
                setDraftStatus(job.status);
                setEditing(false);
              }}
              className="btn btn-secondary btn-sm"
            >
              <X size={13} /> Cancel
            </button>
          </div>
        </div>
      ) : (
        /* ---- View mode ---- */
        <>
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <StatusPill status={job.status} jobId={job.id} />
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => setEditing(true)}
                className="icon-btn"
                title="Edit"
              >
                <Pencil size={14} />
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
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
            {job.notes}
          </p>

          {(job.appliedDate || safeLink) && (
            <details className="group mt-3">
              <summary className="eyebrow cursor-pointer select-none transition-colors hover:text-ink">
                Details
              </summary>
              <div className="mt-2 space-y-1 pl-1 text-sm text-muted">
                {job.appliedDate && (
                  <p>
                    <span className="font-semibold text-ink">Applied:</span>{" "}
                    {new Date(job.appliedDate + "T00:00:00").toLocaleDateString("en-US", {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                )}
                {safeLink && (
                  <p>
                    <a
                      href={safeLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-teal underline-offset-2 hover:underline"
                    >
                      Job posting <ExternalLink size={11} />
                    </a>
                  </p>
                )}
              </div>
            </details>
          )}

          <p className="mt-3 font-mono text-[0.65rem] text-faint">
            {new Date(job.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Add form
// ---------------------------------------------------------------------------
function AddJobForm({ onAdded }: { onAdded?: () => void }) {
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<JobStatus>("awaiting");
  const [appliedDate, setAppliedDate] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);

  const canSubmit = notes.trim().length > 0;

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!canSubmit) return;
      setBusy(true);
      try {
        await addJob({
          notes: notes.trim(),
          status,
          appliedDate: appliedDate || undefined,
          link: link.trim() || undefined,
        });
        setNotes("");
        setStatus("awaiting");
        setAppliedDate("");
        setLink("");
        onAdded?.();
      } finally {
        setBusy(false);
      }
    },
    [notes, status, appliedDate, link, canSubmit, onAdded]
  );

  return (
    <form onSubmit={handleSubmit} className="card pop-olive p-5 mb-10 space-y-3">
      <div>
        <label className="label">Write-up / notes</label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="field"
          placeholder="Job title, company, your thoughts…"
          required
        />
      </div>

      <div>
        <label className="label">Status</label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as JobStatus)}
          className="field"
        >
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {JOB_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>

      <details>
        <summary className="eyebrow cursor-pointer select-none hover:text-ink">
          Details (optional)
        </summary>
        <div className="mt-3 space-y-3">
          <div>
            <label className="label">Date applied</label>
            <input
              type="date"
              value={appliedDate}
              onChange={(e) => setAppliedDate(e.target.value)}
              className="field"
            />
          </div>
          <div>
            <label className="label">Job posting link</label>
            <input
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://…"
              className="field"
            />
          </div>
        </div>
      </details>

      <div className="pt-1">
        <button
          type="submit"
          disabled={!canSubmit || busy}
          className="btn btn-primary"
        >
          <Plus size={15} />
          Add job
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
const FILTER_OPTIONS: Array<{ value: JobStatus | "all"; label: string }> = [
  { value: "all", label: "All" },
  ...ALL_STATUSES.map((s) => ({ value: s, label: JOB_STATUS_LABELS[s] })),
];

export default function JobsPage() {
  const jobs = useJobs();
  const [filter, setFilter] = useState<JobStatus | "all">("all");

  const filtered =
    filter === "all" ? jobs : jobs.filter((j) => j.status === filter);

  const countFor = (s: JobStatus | "all") =>
    s === "all" ? jobs.length : jobs.filter((j) => j.status === s).length;

  return (
    <div>
      <PageHeader
        title="Jobs"
        eyebrow="Applications tracker"
        subtitle="Log every application, track its status, and keep your notes in one place."
      />

      <AddJobForm />

      {/* Filter chips */}
      {jobs.length > 0 && (
        <div className="-mx-1 mb-6 flex flex-wrap gap-1.5 px-1">
          {FILTER_OPTIONS.map(({ value, label }) => {
            const count = countFor(value);
            if (value !== "all" && count === 0) return null;
            const active = filter === value;
            return (
              <button
                key={value}
                onClick={() => setFilter(value)}
                className={[
                  "rounded-full border-2 px-3 py-1 text-[0.65rem] font-semibold uppercase tracking-[0.14em] transition-colors",
                  active
                    ? "border-outline bg-ink text-paper shadow-[2px_2px_0_0_var(--rust)]"
                    : "border-transparent text-muted hover:bg-mustard/25 hover:text-ink",
                ].join(" ")}
              >
                {label}
                {count > 0 && (
                  <span
                    className={`ml-1.5 font-mono text-[0.6rem] ${active ? "text-paper/70" : "text-faint"}`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Cards */}
      {filtered.length === 0 ? (
        jobs.length === 0 ? (
          <EmptyState message="No applications logged yet." />
        ) : (
          <EmptyState message={`No jobs with status "${JOB_STATUS_LABELS[filter as JobStatus]}".`} />
        )
      ) : (
        <div className="space-y-5">
          {filtered.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      )}
    </div>
  );
}
