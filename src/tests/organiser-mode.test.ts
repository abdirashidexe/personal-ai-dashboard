import { describe, it, expect } from "vitest";
import { organiserMode } from "@/lib/organise/mode";
import type { Settings } from "@/lib/schemas";
import { DEFAULT_SETTINGS } from "@/lib/schemas";

function makeSettings(overrides: Partial<Settings> = {}): Settings {
  return { ...DEFAULT_SETTINGS, ...overrides };
}

describe("organiserMode", () => {
  it("returns basic/off when aiEnabled is false", () => {
    const mode = organiserMode(makeSettings({ aiEnabled: false }));
    expect(mode.kind).toBe("basic");
    if (mode.kind === "basic") expect(mode.reason).toBe("off");
  });

  it("returns basic/noModel when aiEnabled but no model set", () => {
    const mode = organiserMode(
      makeSettings({ aiEnabled: true, ollamaModel: "", ollamaBaseUrl: "http://127.0.0.1:11434" })
    );
    expect(mode.kind).toBe("basic");
    if (mode.kind === "basic") expect(mode.reason).toBe("noModel");
  });

  it("returns basic/badUrl when aiEnabled and model set but URL is invalid", () => {
    const mode = organiserMode(
      makeSettings({ aiEnabled: true, ollamaModel: "llama3.2", ollamaBaseUrl: "not-a-url" })
    );
    expect(mode.kind).toBe("basic");
    if (mode.kind === "basic") expect(mode.reason).toBe("badUrl");
  });

  it("returns ai with model name when fully configured", () => {
    const mode = organiserMode(
      makeSettings({
        aiEnabled: true,
        ollamaModel: "llama3.2",
        ollamaBaseUrl: "http://127.0.0.1:11434",
      })
    );
    expect(mode.kind).toBe("ai");
    if (mode.kind === "ai") expect(mode.model).toBe("llama3.2");
  });

  it("returns basic/off when aiEnabled is undefined (old export)", () => {
    const mode = organiserMode(makeSettings({ aiEnabled: undefined }));
    expect(mode.kind).toBe("basic");
    if (mode.kind === "basic") expect(mode.reason).toBe("off");
  });
});
