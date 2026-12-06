"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useAllCaptures, useAllItems, useSettings } from "@/db/hooks";
import { ItemRow } from "@/components/ItemRow";
import { Section } from "@/components/Section";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
// formatDate available via @/lib/time if needed

const CAPTURE_POPS = ["pop-teal", "pop-rust", "pop-olive", "pop-mustard"];

export default function InboxPage() {
  const captures = useAllCaptures();
  const items = useAllItems();
  const settings = useSettings();

  // Group items by captureId
  const itemsByCapture = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const item of items) {
      if (item.captureId) {
        const list = map.get(item.captureId) ?? [];
        list.push(item);
        map.set(item.captureId, list);
      }
    }
    return map;
  }, [items]);

  // Items with no date and no captureId link
  const undatedItems = useMemo(
    () =>
      items.filter(
        (i) =>
          i.type === "task" &&
          !i.dueDate &&
          i.status === "open"
      ),
    [items]
  );

  return (
    <div>
      <PageHeader
        title="Inbox"
        eyebrow="Captured & waiting"
        subtitle="Recent captures and items waiting for context."
      />

      {/* Captures with their items */}
      {captures.length > 0 && (
        <Section title="Recent captures" tone="teal" bare>
          <div className="space-y-7">
            {captures.map((capture, i) => {
              const captureItems = itemsByCapture.get(capture.id) ?? [];
              return (
                <div key={capture.id} className={`card ${CAPTURE_POPS[i % CAPTURE_POPS.length]} p-5`}>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-xs font-bold text-ink">
                      {new Date(capture.createdAt).toLocaleString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                    <span className="chip" style={{ "--tone": "var(--teal)" } as React.CSSProperties}>
                      {capture.linesIn} in → {capture.itemsOut} out
                    </span>
                  </div>
                  <details className="group mb-2">
                    <summary className="eyebrow cursor-pointer select-none transition-colors hover:text-ink">
                      Original text
                    </summary>
                    <pre className="mt-2 whitespace-pre-wrap rounded-xl border-[1.5px] border-dashed border-line bg-sunk p-3 font-sans text-sm leading-relaxed text-muted">
                      {capture.text}
                    </pre>
                  </details>
                  {captureItems.length > 0 ? (
                    <div className="rows">
                      {captureItems.map((item) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          use12h={settings.use12h}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm italic text-muted">No items saved from this capture.</p>
                  )}
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {/* Undated items */}
      {undatedItems.length > 0 && (
        <Section title="No date" tone="tan">
          {undatedItems.map((item) => (
            <ItemRow
              key={item.id}
              item={item}
              use12h={settings.use12h}
            />
          ))}
        </Section>
      )}

      {captures.length === 0 && undatedItems.length === 0 && (
        <EmptyState message="Nothing here yet.">
          <Link href="/" className="btn btn-secondary mt-5">
            Start capturing on Today
          </Link>
        </EmptyState>
      )}
    </div>
  );
}
