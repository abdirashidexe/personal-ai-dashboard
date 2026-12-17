"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FocusTimer } from "@/components/FocusTimer";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useSettings } from "@/db/hooks";
import { SITE_ICONS, DEFAULT_SITE_ICON } from "@/lib/siteIcons";

const links = [
  { href: "/", label: "Today" },
  { href: "/inbox", label: "Inbox" },
  { href: "/jobs", label: "Jobs" },
  { href: "/resources", label: "Resources" },
  { href: "/reminders", label: "Reminders" },
  { href: "/meals", label: "Meals" },
  { href: "/focus", label: "Focus" },
  { href: "/settings", label: "Settings" },
];

export function Nav() {
  const path = usePathname();
  const settings = useSettings();
  const SiteIcon = SITE_ICONS[settings.siteIcon ?? DEFAULT_SITE_ICON] ?? SITE_ICONS[DEFAULT_SITE_ICON];

  return (
    <header className="sticky top-0 z-20">
      <div className="border-b-2 border-outline bg-paper/90 backdrop-blur-sm">
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          <div className="flex h-16 items-center justify-between gap-3">
            <Link href="/" className="group flex shrink-0 items-center gap-2 text-ink">
              <span className="relative grid size-9 place-items-center rounded-full border-2 border-outline bg-mustard shadow-[2px_2px_0_0_var(--rust)]">
                <SiteIcon
                  size={20}
                  aria-hidden="true"
                  className="text-on-mustard group-hover:animate-jiggle"
                />
              </span>
              <span className="sr-only font-display text-2xl font-black italic tracking-tight sm:not-sr-only">
                aporia
              </span>
            </Link>

            <ThemeToggle />
          </div>

          <nav className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-3">
            {links.map(({ href, label }) => {
              const active = href === "/" ? path === "/" : path.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "rounded-full border-2 px-3.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.18em] transition-colors",
                    active
                      ? "border-outline bg-ink text-paper shadow-[2px_2px_0_0_var(--rust)]"
                      : "border-transparent text-muted hover:bg-mustard/25 hover:text-ink",
                  ].join(" ")}
                >
                  {label}
                </Link>
              );
            })}

            {/* Focus timer — lives in the nav row like a pinned action item */}
            <div className="ml-auto pl-1">
              <FocusTimer />
            </div>
          </nav>
        </div>
      </div>
      <div className="trim h-[9px]" />
    </header>
  );
}
