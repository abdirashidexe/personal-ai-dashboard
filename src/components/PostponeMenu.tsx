"use client";

import { useState } from "react";
import { addDays, format } from "date-fns";

interface PostponeMenuProps {
  onPostpone: (dueDate: string | undefined) => void;
  onClose: () => void;
}

const MENU_ITEM =
  "w-full rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-mustard/25";

export function PostponeMenu({ onPostpone, onClose }: PostponeMenuProps) {
  const [customDate, setCustomDate] = useState("");

  const tomorrow = format(addDays(new Date(), 1), "yyyy-MM-dd");

  return (
    <div className="card pop-teal absolute right-0 top-9 z-20 w-60 space-y-1.5 p-3">
      <p className="eyebrow px-3 pb-1 pt-0.5">Postpone to…</p>
      <button
        onClick={() => { onPostpone(tomorrow); onClose(); }}
        className={`${MENU_ITEM} font-medium text-ink`}
      >
        Tomorrow
      </button>
      <div className="flex items-center gap-2 px-1">
        <input
          type="date"
          value={customDate}
          min={tomorrow}
          onChange={(e) => setCustomDate(e.target.value)}
          className="field field-sm flex-1"
        />
        {customDate && (
          <button
            onClick={() => { onPostpone(customDate); onClose(); }}
            className="btn btn-primary btn-sm"
          >
            Set
          </button>
        )}
      </div>
      <button
        onClick={() => { onPostpone(undefined); onClose(); }}
        className={`${MENU_ITEM} text-muted`}
      >
        No date
      </button>
      <button
        onClick={onClose}
        className={`${MENU_ITEM} text-faint`}
      >
        Cancel
      </button>
    </div>
  );
}
