import type { ReactNode } from "react";
import { Starburst } from "@/components/retro/shapes";

export type Tone = "rust" | "mustard" | "olive" | "teal" | "tan";

const TONE_TEXT: Record<Tone, string> = {
  rust: "text-rust",
  mustard: "text-mustard",
  olive: "text-olive",
  teal: "text-teal",
  tan: "text-tan",
};

interface SectionProps {
  title: string;
  children: ReactNode;
  empty?: string;
  tone?: Tone;
  /** Render children directly instead of inside a card. */
  bare?: boolean;
  /** Control shown at the end of the heading (e.g. an Add button). Minimal style only shows it on carded sections. */
  action?: ReactNode;
}

export function Section({ title, children, empty, tone = "rust", bare, action }: SectionProps) {
  return (
    <section className="mb-10">
      <div className="mb-4 flex items-center gap-2.5 minimal:hidden">
        <h2 className="flex flex-1 items-center gap-2.5 text-[0.7rem] font-semibold uppercase tracking-[0.24em] text-ink">
          <Starburst size={14} rays={8} className={`decor ${TONE_TEXT[tone]}`} />
          {title}
          <span aria-hidden="true" className="h-0 flex-1 border-t-[3px] border-dotted border-line" />
        </h2>
        {action}
      </div>
      {children ? (
        bare ? (
          children
        ) : (
          <div className={`card pop-${tone} rows px-5 py-1`}>
            <div className="card-head hidden items-center justify-between gap-3 minimal:flex">
              {title}
              {action}
            </div>
            {children}
          </div>
        )
      ) : (
        <p className="text-sm italic text-muted">{empty ?? "Nothing here."}</p>
      )}
    </section>
  );
}
