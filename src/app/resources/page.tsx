"use client";

import { useState, useCallback } from "react";
import { Trash2, Pencil, Check, X, ExternalLink, Plus } from "lucide-react";
import { useResources } from "@/db/hooks";
import { addResource, updateResource, deleteResource } from "@/db/repositories/resources";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import type { Resource } from "@/lib/schemas";

// ---------------------------------------------------------------------------
// Individual resource card
// ---------------------------------------------------------------------------
function ResourceCard({ resource }: { resource: Resource }) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draftTitle, setDraftTitle] = useState(resource.title);
  const [draftLink, setDraftLink] = useState(resource.link);

  const handleSave = useCallback(async () => {
    const trimTitle = draftTitle.trim();
    const trimLink = draftLink.trim();
    if (!trimTitle || !trimLink) return;
    await updateResource(resource.id, {
      title: trimTitle,
      link: trimLink,
    });
    setEditing(false);
  }, [resource.id, draftTitle, draftLink]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Escape") {
        setDraftTitle(resource.title);
        setDraftLink(resource.link);
        setEditing(false);
      }
    },
    [resource.title, resource.link]
  );

  const handleDelete = useCallback(async () => {
    await deleteResource(resource.id);
  }, [resource.id]);

  const safeLink =
    resource.link && /^https?:\/\//.test(resource.link) ? resource.link : null;

  return (
    <div className="card pop-teal p-5">
      {editing ? (
        /* ---- Edit mode ---- */
        <div className="space-y-3">
          <div>
            <label className="label">Title</label>
            <input
              autoFocus
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={handleKeyDown}
              className="field"
              placeholder="A cool research paper, a useful guide…"
            />
          </div>

          <div>
            <label className="label">Link</label>
            <input
              type="url"
              value={draftLink}
              onChange={(e) => setDraftLink(e.target.value)}
              onKeyDown={handleKeyDown}
              className="field"
              placeholder="https://…"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleSave}
              disabled={!draftTitle.trim() || !draftLink.trim()}
              className="btn btn-primary btn-sm"
            >
              <Check size={13} strokeWidth={2.5} /> Save
            </button>
            <button
              onClick={() => {
                setDraftTitle(resource.title);
                setDraftLink(resource.link);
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
          <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              {safeLink ? (
                <a
                  href={safeLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-display text-lg font-bold leading-snug text-ink hover:text-teal transition-colors"
                >
                  {resource.title}
                  <ExternalLink size={14} className="flex-shrink-0 text-muted" />
                </a>
              ) : (
                <p className="font-display text-lg font-bold leading-snug text-ink">
                  {resource.title}
                </p>
              )}
            </div>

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

          {safeLink && (
            <p className="mb-2 truncate font-mono text-xs text-muted">
              {safeLink}
            </p>
          )}

          <p className="font-mono text-[0.65rem] text-faint">
            Added{" "}
            {new Date(resource.createdAt).toLocaleDateString("en-US", {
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
function AddResourceForm({ onAdded }: { onAdded?: () => void }) {
  const [title, setTitle] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);

  const canSubmit = title.trim().length > 0 && link.trim().length > 0;

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!canSubmit) return;
      setBusy(true);
      try {
        await addResource({
          title: title.trim(),
          link: link.trim(),
        });
        setTitle("");
        setLink("");
        onAdded?.();
      } finally {
        setBusy(false);
      }
    },
    [title, link, canSubmit, onAdded]
  );

  return (
    <form onSubmit={handleSubmit} className="card pop-olive p-5 mb-10 space-y-3">
      <div>
        <label className="label">Title</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="field"
          placeholder="A cool research paper, a useful resume guide, a LinkedIn post…"
          required
        />
      </div>

      <div>
        <label className="label">Link</label>
        <input
          type="url"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          className="field"
          placeholder="https://…"
          required
        />
      </div>

      <div className="pt-1">
        <button
          type="submit"
          disabled={!canSubmit || busy}
          className="btn btn-primary"
        >
          <Plus size={15} />
          Save resource
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function ResourcesPage() {
  const resources = useResources();

  return (
    <div>
      <PageHeader
        title="Resources"
        eyebrow="Links & references"
        subtitle="Stash any link worth revisiting — research papers, guides, posts, whatever."
      />

      <AddResourceForm />

      {resources.length === 0 ? (
        <EmptyState message="No resources saved yet." />
      ) : (
        <div className="space-y-5">
          {resources.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      )}
    </div>
  );
}
