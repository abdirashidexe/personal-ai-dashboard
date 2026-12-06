import { describe, it, expect } from "vitest";
import { organise } from "@/lib/organise";
import { FIXTURE_LINES } from "./fixtures/sample-input";
import type { DraftItem } from "@/lib/schemas";

// Fixed now = Wednesday 2024-11-20
const NOW = new Date("2024-11-20T10:00:00");

describe("organise – linesIn === itemsOut invariant", () => {
  it("holds for every individual fixture line", () => {
    for (const fixture of FIXTURE_LINES) {
      const result = organise(fixture.input, NOW);
      const total = result.drafts.length + result.needsReview.length;
      expect(total).toBe(result.linesIn);
    }
  });

  it("holds for the full combined input", () => {
    const combined = FIXTURE_LINES.map((f) => f.input).join("\n");
    const result = organise(combined, NOW);
    expect(result.drafts.length + result.needsReview.length).toBe(result.linesIn);
  });
});

describe("organise – rules don't invent details", () => {
  FIXTURE_LINES.forEach((fixture) => {
    it(`"${fixture.input.slice(0, 50)}" — ${fixture.note}`, () => {
      const result = organise(fixture.input, NOW);

      if (fixture.expectedType === "review") {
        expect(result.needsReview).toHaveLength(1);
        return;
      }

      expect(result.drafts).toHaveLength(1);
      const draft = result.drafts[0];

      expect(draft.type).toBe(fixture.expectedType);

      if (fixture.expectedCategory) {
        expect(draft.category).toBe(fixture.expectedCategory);
      }

      // Date: only present if the fixture expects it
      if (!fixture.hasDate) {
        expect(draft.dueDate).toBeUndefined();
        expect(draft.date).toBeUndefined();
      } else {
        const hasResolved = !!draft.dueDate || !!draft.date;
        expect(hasResolved).toBe(true);
      }

      // Time: only present if fixture expects it
      if (!fixture.hasTime) {
        expect(draft.startTime).toBeUndefined();
        expect(draft.time).toBeUndefined();
      } else {
        const hasTime = !!draft.startTime || !!draft.time;
        expect(hasTime).toBe(true);
      }

      // Duration: only present if fixture expects it
      if (!fixture.hasDuration) {
        expect(draft.durationMin).toBeUndefined();
      } else {
        expect(draft.durationMin).toBeDefined();
        expect(draft.durationMin).toBeGreaterThan(0);
      }

      // Condition
      if (!fixture.hasCondition) {
        expect(draft.condition).toBeUndefined();
      } else {
        expect(draft.condition).toBeDefined();
        expect(draft.condition?.text).toBeTruthy();
      }

      // Dependency
      if (!fixture.hasDependency) {
        expect(draft.dependency).toBeUndefined();
      } else {
        expect(draft.dependency).toBeDefined();
        expect(draft.dependency?.text).toBeTruthy();
      }

      // List name
      if (fixture.listName) {
        expect((draft as DraftItem).listName).toBe(fixture.listName);
      }
    });
  });
});
