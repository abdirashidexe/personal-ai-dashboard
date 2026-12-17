"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Inbox, Sparkles } from "lucide-react";
import { createCapture } from "@/db/repositories/captures";
import { splitInput } from "@/lib/organise/split";
import { startOrganise } from "@/lib/organise/start";
import { Boomerang } from "@/components/retro/shapes";
import { OrganiserModeChip } from "@/components/OrganiserModeChip";
import { nanoid } from "nanoid";

export function CaptureBox() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleDropInInbox() {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setSaved(false);

    try {
      const chunks = splitInput(text);
      await createCapture({
        id: nanoid(),
        text,
        linesIn: chunks.length,
        itemsOut: 0,
        // sortedAt intentionally omitted — this dump is unsorted
      });
      setText("");
      setSaved(true);
      // Hide the confirmation after 3 s
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function handleOrganiseNow() {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const captureId = nanoid();
      const url = await startOrganise({
        createNew: true,
        captureId,
        text,
        from: "home",
      });
      router.push(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <div className="card pop-mustard relative mb-12 overflow-hidden p-6 sm:p-7">
      <Boomerang
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 -top-5 w-36 rotate-[200deg] text-rust opacity-15"
      />
      <h2 className="relative font-display text-2xl font-bold text-ink">
        What&apos;s on your mind?
      </h2>
      <p className="relative mb-5 mt-1 text-sm text-muted">
        Dump everything here. Don&apos;t worry about organising it.
      </p>
      <textarea
        value={text}
        onChange={(e) => { setText(e.target.value); setSaved(false); }}
        rows={5}
        placeholder="Go to the gym tomorrow morning&#10;Buy milk&#10;Call the doctor if I feel worse&#10;Pray Fajr daily at 5:30am&#10;Submit essay on Monday for 2 hours"
        className="field relative resize-none px-4 py-3 leading-relaxed"
      />
      {error && (
        <p className="mt-2 text-sm text-danger">{error}</p>
      )}
      {saved && (
        <p className="mt-2 text-sm font-semibold text-teal">Saved to Inbox ✓</p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <OrganiserModeChip />
        <div className="flex items-center gap-2">
          <button
            onClick={handleDropInInbox}
            disabled={!text.trim() || loading}
            className="btn btn-secondary"
          >
            <Inbox size={14} />
            {loading ? "Saving…" : "Drop in Inbox"}
          </button>
          <button
            onClick={handleOrganiseNow}
            disabled={!text.trim() || loading}
            className="btn btn-accent"
          >
            <Sparkles size={14} />
            {loading ? "Organising…" : "Organise now"}
          </button>
        </div>
      </div>
    </div>
  );
}
