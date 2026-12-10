import { describe, it, expect } from "vitest";
import { ModelItemSchema, ModelOutputSchema, modelOutputJsonSchema } from "@/lib/ai/schema";

describe("ModelItemSchema", () => {
  it("accepts a minimal valid item", () => {
    const result = ModelItemSchema.safeParse({ i: 0, t: "task", ti: "Buy milk" });
    expect(result.success).toBe(true);
  });

  it("accepts a fully-populated item", () => {
    const result = ModelItemSchema.safeParse({
      i: 3,
      t: "event",
      ti: "Doctor appointment",
      c: "personal",
      d: "2026-12-15",
      st: "09:00",
      du: 60,
    });
    expect(result.success).toBe(true);
  });

  it("strips control characters from ti", () => {
    const result = ModelItemSchema.safeParse({
      i: 0,
      t: "task",
      ti: "Buy\x00milk\x1f",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.ti).toBe("Buymilk");
  });

  it("strips control characters from cd", () => {
    const result = ModelItemSchema.safeParse({
      i: 0,
      t: "task",
      ti: "Go to gym",
      cd: "it\x01s open",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.cd).toBe("its open");
  });

  it("rejects title longer than 200 characters", () => {
    const result = ModelItemSchema.safeParse({
      i: 0,
      t: "task",
      ti: "x".repeat(201),
    });
    expect(result.success).toBe(false);
  });

  it("rejects condition text longer than 200 characters", () => {
    const result = ModelItemSchema.safeParse({
      i: 0,
      t: "task",
      ti: "test",
      cd: "y".repeat(201),
    });
    expect(result.success).toBe(false);
  });

  it("rejects unknown extra keys (strictObject)", () => {
    const result = ModelItemSchema.safeParse({
      i: 0,
      t: "task",
      ti: "test",
      unexpectedField: "oops",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid type enum", () => {
    const result = ModelItemSchema.safeParse({
      i: 0,
      t: "todo", // not in ItemTypeSchema
      ti: "test",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid category enum", () => {
    const result = ModelItemSchema.safeParse({
      i: 0,
      t: "task",
      ti: "test",
      c: "gaming", // not in CategorySchema
    });
    expect(result.success).toBe(false);
  });

  it("rejects st that does not match HH:mm", () => {
    const result = ModelItemSchema.safeParse({
      i: 0,
      t: "event",
      ti: "Meeting",
      st: "8am", // not HH:mm
    });
    expect(result.success).toBe(false);
  });

  it("rejects d that does not match YYYY-MM-DD", () => {
    const result = ModelItemSchema.safeParse({
      i: 0,
      t: "task",
      ti: "Task",
      d: "12/25/2026", // not YYYY-MM-DD
    });
    expect(result.success).toBe(false);
  });

  it("rejects du outside 1–1440", () => {
    expect(ModelItemSchema.safeParse({ i: 0, t: "task", ti: "x", du: 0 }).success).toBe(false);
    expect(ModelItemSchema.safeParse({ i: 0, t: "task", ti: "x", du: 1441 }).success).toBe(false);
    expect(ModelItemSchema.safeParse({ i: 0, t: "task", ti: "x", du: 1 }).success).toBe(true);
    expect(ModelItemSchema.safeParse({ i: 0, t: "task", ti: "x", du: 1440 }).success).toBe(true);
  });
});

describe("ModelOutputSchema", () => {
  it("accepts an empty items array", () => {
    expect(ModelOutputSchema.safeParse({ items: [] }).success).toBe(true);
  });

  it("rejects extra keys at top level", () => {
    expect(
      ModelOutputSchema.safeParse({ items: [], extra: "field" }).success
    ).toBe(false);
  });
});

describe("modelOutputJsonSchema", () => {
  it("is a plain object", () => {
    expect(typeof modelOutputJsonSchema).toBe("object");
    expect(modelOutputJsonSchema).not.toBeNull();
  });

  it("has an items property", () => {
    const props = (modelOutputJsonSchema as { properties?: Record<string, unknown> })
      .properties;
    expect(props).toBeDefined();
    expect(props!.items).toBeDefined();
  });

  it("does not contain $schema (stripped for Ollama compatibility)", () => {
    expect("$schema" in modelOutputJsonSchema).toBe(false);
  });

  it("has additionalProperties: false (from strictObject)", () => {
    expect(modelOutputJsonSchema.additionalProperties).toBe(false);
  });
});
