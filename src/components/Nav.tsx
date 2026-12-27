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

  const activeLabel = links.find(({ href }) =>
    href === "/" ? path === "/" : path.startsWith(href)
  )?.label;

  return (
    <header className="sticky top-0 z-20">
      {/* Nav bar — mid-century: paper/blur; minimal: solid nav-bg + 1px border */}
      <div className="border-b-2 border-outline bg-paper/90 backdrop-blur-sm minimal:border-b minimal:border-outline minimal:bg-[var(--nav-bg)] minimal:backdrop-blur-none">
        <div className="mx-auto max-w-3xl px-5 sm:px-6 minimal:max-w-[900px]">
          <div className="flex h-16 items-center justify-between gap-3">
            <div className="flex shrink-0 items-center gap-3">
              <Link href="/" className="group flex shrink-0 items-center gap-2 text-ink">
                {/* Logo badge — mid-century: mustard circle; minimal: flat icon */}
                <span className="relative grid size-9 place-items-center rounded-full border-2 border-outline bg-mustard shadow-[2px_2px_0_0_var(--rust)] minimal:bg-transparent minimal:border-0 minimal:shadow-none">
                  <SiteIcon
                    size={20}
                    aria-hidden="true"
                    className="text-on-mustard group-hover:animate-jiggle minimal:text-ink"
                  />
                </span>
                {/* Logo text — hidden in minimal; breadcrumb replaces it */}
                <span className="sr-only font-display text-2xl font-black italic tracking-tight sm:not-sr-only minimal:hidden">
                  aporia
                </span>
              </Link>

              {/* Breadcrumb — only visible in minimal */}
              <span className="hidden minimal:flex items-center gap-1.5 text-sm text-muted" aria-label="breadcrumb">
                <span className="font-medium text-ink">aporia</span>
                {activeLabel && activeLabel !== "Today" && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span>{activeLabel}</span>
                  </>
                )}
              </span>
            </div>

            <ThemeToggle />
          </div>

          <nav className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-3 minimal:gap-0 minimal:pb-0">
            {links.map(({ href, label }) => {
              const active = href === "/" ? path === "/" : path.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    // Mid-century pill style
                    "rounded-full border-2 px-3.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.18em] transition-colors",
                    // Minimal tab style overrides
                    "minimal:rounded-none minimal:border-0 minimal:border-b-2 minimal:px-3.5 minimal:py-3 minimal:text-sm minimal:font-medium minimal:normal-case minimal:tracking-normal",
                    active
                      ? "border-outline bg-ink text-paper shadow-[2px_2px_0_0_var(--rust)] minimal:bg-transparent minimal:text-ink minimal:border-[var(--rust)] minimal:shadow-none"
                      : "border-transparent text-muted hover:bg-mustard/25 hover:text-ink minimal:border-transparent minimal:text-muted minimal:hover:bg-transparent minimal:hover:text-ink",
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
