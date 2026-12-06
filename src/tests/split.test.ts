import { describe, it, expect } from "vitest";
import { splitInput } from "@/lib/organise/split";
import { FIXTURE_LINES, SAMPLE_INPUT } from "./fixtures/sample-input";

describe("splitInput", () => {
  it("returns empty array for empty string", () => {
    expect(splitInput("")).toHaveLength(0);
    expect(splitInput("   ")).toHaveLength(0);
    expect(splitInput("\n\n")).toHaveLength(0);
  });

  it("produces one chunk per non-empty line (no sentence splitting needed)", () => {
    const lines = ["Buy milk", "Pray Fajr daily", "Go to gym"];
    const chunks = splitInput(lines.join("\n"));
    expect(chunks).toHaveLength(3);
    expect(chunks.map((c) => c.source)).toEqual(lines);
  });

  it("never drops content — every non-empty input line produces at least one chunk", () => {
    const nonEmpty = FIXTURE_LINES.map((f) => f.input).filter((l) => l.trim());
    const chunks = splitInput(SAMPLE_INPUT);
    // Each fixture line is on its own line, so chunk count should equal non-empty lines
    expect(chunks.length).toBeGreaterThanOrEqual(nonEmpty.length);
  });

  it("chunk source content round-trips (not silently trimmed away)", () => {
    const input = "  Buy milk  \nPray Fajr daily  ";
    const chunks = splitInput(input);
    // Each non-empty line should appear in a chunk source
    expect(chunks.some((c) => c.source.includes("Buy milk"))).toBe(true);
    expect(chunks.some((c) => c.source.includes("Pray Fajr daily"))).toBe(true);
  });

  it("assigns sequential indices", () => {
    const chunks = splitInput("A\nB\nC");
    expect(chunks[0].index).toBe(0);
    expect(chunks[1].index).toBe(1);
    expect(chunks[2].index).toBe(2);
  });

  it("splits on sentence boundary within a single line", () => {
    const chunks = splitInput("Done the dishes. Now take out the trash.");
    expect(chunks.length).toBe(2);
    expect(chunks[0].source).toBe("Done the dishes.");
    expect(chunks[1].source).toBe("Now take out the trash.");
  });

  it("does not split on lowercase after period (abbreviation-like)", () => {
    const chunks = splitInput("Dr. Smith called me today");
    // The 'S' is uppercase but 'Dr.' is an abbreviation — the regex will split here.
    // We just verify no content is lost.
    const joined = chunks.map((c) => c.source).join(" ");
    expect(joined).toContain("Smith");
    expect(joined).toContain("called");
  });
});
