import { describe, it, expect } from "vitest";
import { resolveRelativeDate, extractTime, extractDuration } from "@/lib/organise/dates";

// Fixed "now" = Wednesday 2024-11-20 (a Wednesday)
const NOW = new Date("2024-11-20T10:00:00");
const TODAY_STR = "2024-11-20";

describe("resolveRelativeDate", () => {
  it("resolves 'tonight' to today", () => {
    const { date, phrase } = resolveRelativeDate("Call John tonight", NOW);
    expect(date).toBe(TODAY_STR);
    expect(phrase).toBe("tonight");
  });

  it("resolves 'today' to today", () => {
    const { date, phrase } = resolveRelativeDate("Meeting today at 3pm", NOW);
    expect(date).toBe(TODAY_STR);
    expect(phrase).toBe("today");
  });

  it("resolves 'tomorrow' to next day", () => {
    const { date } = resolveRelativeDate("Go to gym tomorrow", NOW);
    expect(date).toBe("2024-11-21");
  });

  it("resolves 'Monday' to the NEXT Monday (today is Wednesday)", () => {
    const { date, phrase } = resolveRelativeDate("Submit essay on Monday", NOW);
    // Next Monday from Wed 2024-11-20 is 2024-11-25
    expect(date).toBe("2024-11-25");
    expect(phrase).toBe("Monday");
  });

  it("resolves 'Wednesday' to same day if today is Wednesday", () => {
    const { date } = resolveRelativeDate("Call on Wednesday", NOW);
    expect(date).toBe(TODAY_STR); // same day
  });

  it("resolves 'Friday' to this coming Friday", () => {
    const { date } = resolveRelativeDate("Gym on Friday", NOW);
    expect(date).toBe("2024-11-22");
  });

  it("resolves 'this weekend' to Saturday", () => {
    const { date } = resolveRelativeDate("Rest this weekend", NOW);
    expect(date).toBe("2024-11-23"); // next Saturday
  });

  it("returns undefined date but sets phrase for 'next week'", () => {
    const { date, phrase } = resolveRelativeDate("Plan next week", NOW);
    expect(date).toBeUndefined();
    expect(phrase).toBe("next week");
  });

  it("returns no date or phrase for plain text", () => {
    const { date, phrase } = resolveRelativeDate("Buy milk", NOW);
    expect(date).toBeUndefined();
    expect(phrase).toBeUndefined();
  });
});

describe("extractTime", () => {
  it("extracts 12-hour time 8 PM", () => {
    expect(extractTime("Call at 8 PM")).toBe("20:00");
  });

  it("extracts 12-hour time 8:30pm", () => {
    expect(extractTime("Meeting at 8:30pm")).toBe("20:30");
  });

  it("extracts 12-hour time 12 AM (midnight)", () => {
    expect(extractTime("Reminder at 12 AM")).toBe("00:00");
  });

  it("extracts 12-hour time 12 PM (noon)", () => {
    expect(extractTime("Lunch at 12 PM")).toBe("12:00");
  });

  it("extracts 24-hour time 14:00", () => {
    expect(extractTime("Team call at 14:00")).toBe("14:00");
  });

  it("extracts 24-hour time 09:30", () => {
    expect(extractTime("Fajr at 05:30")).toBe("05:30");
  });

  it("returns undefined when no time", () => {
    expect(extractTime("Buy milk")).toBeUndefined();
  });
});

describe("extractDuration", () => {
  it("extracts 'for 1 hour' as 60 min", () => {
    expect(extractDuration("Work for 1 hour")).toBe(60);
  });

  it("extracts 'for 2 hours' as 120 min", () => {
    expect(extractDuration("Study for 2 hours")).toBe(120);
  });

  it("extracts 'for 30 mins' as 30", () => {
    expect(extractDuration("Run for 30 mins")).toBe(30);
  });

  it("extracts 'for 45 minutes' as 45", () => {
    expect(extractDuration("Read for 45 minutes")).toBe(45);
  });

  it("returns undefined when no duration", () => {
    expect(extractDuration("Buy milk")).toBeUndefined();
  });

  it("returns undefined for time-only text without 'for'", () => {
    expect(extractDuration("at 8 PM")).toBeUndefined();
  });
});
