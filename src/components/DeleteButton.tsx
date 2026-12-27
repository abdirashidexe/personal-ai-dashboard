"use client";

import { useState } from "react";
import { Trash2, X } from "lucide-react";

/** Trash icon that asks for confirmation before calling `onDelete`. */
export function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false);

  if (confirming) {
    return (
      <div className="flex items-center gap-1">
        <button onClick={onDelete} className="btn btn-danger btn-sm">
          Delete
        </button>
        <button
          onClick={() => setConfirming(false)}
          className="icon-btn"
          title="Keep"
        >
          <X size={13} />
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => setConfirming(true)}
      className="icon-btn icon-btn-danger"
      title="Delete"
    >
      <Trash2 size={15} />
    </button>
  );
}
