import type { ReactNode } from "react";
import { Atom, Boomerang, Starburst } from "@/components/retro/shapes";

/** Little UPA-style vignette for empty screens. */
export function EmptyState({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <div aria-hidden="true" className="decor relative mb-6 h-28 w-40">
        <div className="absolute left-1/2 top-1/2 size-20 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-outline bg-mustard" />
        <Boomerang className="absolute -left-1 bottom-0 w-24 -rotate-12 text-rust" />
        <Atom className="absolute right-0 top-0 w-14 text-teal" />
        <Starburst size={18} className="animate-twinkle absolute left-3 top-2 text-ink" />
        <Starburst size={12} className="animate-twinkle absolute bottom-3 right-5 text-olive [animation-delay:1.2s]" />
      </div>
      <p className="font-display text-lg italic text-muted">{message}</p>
      {children}
    </div>
  );
}
