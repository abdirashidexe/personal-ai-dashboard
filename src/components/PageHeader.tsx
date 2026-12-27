import type { ReactNode } from "react";
import { BouncyText } from "@/components/retro/BouncyText";
import { Squiggle, Starburst } from "@/components/retro/shapes";

interface PageHeaderProps {
  title: string;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  bouncy?: boolean;
}

export function PageHeader({ title, eyebrow, subtitle, leading, bouncy }: PageHeaderProps) {
  return (
    <header className="mb-9 flex items-start gap-4">
      {leading}
      <div className="min-w-0">
        {eyebrow && (
          <p className="eyebrow mb-2 flex items-center gap-2">
            <Starburst size={11} className="decor text-rust" />
            {eyebrow}
          </p>
        )}
        <h1 className="font-display text-4xl font-black leading-[1.05] tracking-tight text-ink minimal:text-2xl minimal:font-semibold minimal:tracking-normal sm:text-5xl minimal:sm:text-3xl">
          {bouncy ? <BouncyText text={title} /> : title}
        </h1>
        <Squiggle className="decor mt-2 w-28 text-rust" />
        {subtitle && <p className="mt-3 text-sm text-muted">{subtitle}</p>}
      </div>
    </header>
  );
}
