"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { organise } from "@/lib/organise";
import { createCapture } from "@/db/repositories/captures";
import { Boomerang } from "@/components/retro/shapes";

export function CaptureBox() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleOrganise() {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);

    try {
      const result = organise(text, new Date());

      // 1. Save raw capture to DB first
      await createCapture({
        id: result.captureId,
        text,
        linesIn: result.linesIn,
        itemsOut: result.itemsOut,
      });

      // 2. Store drafts in sessionStorage under the capture id
      sessionStorage.setItem(
        `drafts:${result.captureId}`,
        JSON.stringify(result)
      );

      // 3. Navigate to review
      router.push(`/review?capture=${result.captureId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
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
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="Go to the gym tomorrow morning&#10;Buy milk&#10;Call the doctor if I feel worse&#10;Pray Fajr daily at 5:30am&#10;Submit essay on Monday for 2 hours"
        className="field relative resize-none px-4 py-3 leading-relaxed"
      />
      {error && (
        <p className="mt-2 text-sm text-danger">{error}</p>
      )}
      <div className="mt-4 flex justify-end">
        <button
          onClick={handleOrganise}
          disabled={!text.trim() || loading}
          className="btn btn-accent"
        >
          <Sparkles size={14} />
          {loading ? "Organising…" : "Organise my thoughts"}
        </button>
      </div>
    </div>
  );
}
