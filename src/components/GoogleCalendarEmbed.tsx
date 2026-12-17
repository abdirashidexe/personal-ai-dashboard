"use client";

import { useState } from "react";
import { EmbedWindow } from "@/components/EmbedWindow";

// ─── Your calendars ───────────────────────────────────────────────────────────
// Each entry needs an `id` (Calendar ID from Google Calendar Settings) and a
// `color` (hex from Google's palette — the embed ignores arbitrary hex values).
//
// Google's supported embed colors:
//   #D50000  #E67C73  #F4511E  #F6BF26  #33B679  #0B8043
//   #039BE5  #3F51B5  #7986CB  #8E24AA  #616161  #1B887A
const CALENDARS: { id: string; color: string }[] = [
  { id: "abdirashidahmed04@gmail.com",                                                                    color: "#a27e68" }, // personal
  { id: "96359ceb8b4ef3eb5249233c1eaf4bb9be0ce60fbf2fcb04d10f79c65301ba76@group.calendar.google.com",   color: "#a22444" }, // *urgent*
  { id: "20b6345f114d219fa2597e74871974e62dbd0a747aa8d4d885f520ddd06109cb@group.calendar.google.com",   color: "#7d6eb1" }, // chores
  { id: "2d2119f688fcfbd5e54687c6a9acf9fe1c3076d6a0890a699ec4cdf2fc47fab7@group.calendar.google.com",   color: "#b99541" }, // islamic
  { id: "b66f2d4ec064c2cf22f209ac8c279ca4d70e77e5072e9dc9ae73be0e5b156fc2@group.calendar.google.com",   color: "#94a565" }, // school
  { id: "88a0f9c7b7f03c8943ac3ad1a1f3e2694b92ae8bac6b98fe6e4d276fee16bf8e@group.calendar.google.com",   color: "#ac79b1" }, // work
].filter((c) => c.id.length > 0);

type CalendarMode = "AGENDA" | "WEEK" | "MONTH";

const MODE_LABELS: Record<CalendarMode, string> = {
  AGENDA: "Agenda",
  WEEK: "Week",
  MONTH: "Month",
};

const MODES: CalendarMode[] = ["AGENDA", "WEEK", "MONTH"];

function buildEmbedUrl(mode: CalendarMode): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const params = new URLSearchParams({
    ctz: tz,
    mode,
    showTitle: "0",
    showPrint: "0",
    showTabs: "0",
    showCalendars: "0",
    showTz: "0",
  });
  // Each calendar needs src= immediately followed by color= in the URL.
  // The embed matches each color to the preceding src by position.
  for (const { id, color } of CALENDARS) {
    params.append("src", id);
    params.append("color", color);
  }
  return `https://calendar.google.com/calendar/embed?${params.toString()}`;
}

export function GoogleCalendarEmbed() {
  const [mode, setMode] = useState<CalendarMode>("MONTH");

  const toolbar = (
    <div className="flex items-center gap-1 mr-1">
      {MODES.map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => setMode(m)}
          aria-pressed={mode === m}
          className={[
            "rounded-full border-2 px-2.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em] transition-colors",
            mode === m
              ? "border-outline bg-ink text-paper shadow-[2px_2px_0_0_var(--teal)]"
              : "border-transparent text-muted hover:bg-mustard/25 hover:text-ink",
          ].join(" ")}
        >
          {MODE_LABELS[m]}
        </button>
      ))}
    </div>
  );

  return (
    <EmbedWindow
      title="Google Calendar"
      src={buildEmbedUrl(mode)}
      openUrl="https://calendar.google.com/calendar/r"
      height={520}
      toolbar={toolbar}
    />
  );
}
