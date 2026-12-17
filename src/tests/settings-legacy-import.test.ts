/**
 * Verifies that old exports and old IndexedDB rows that contain removed
 * settings fields (aiEnabled, ollamaBaseUrl, ollamaModel) are silently
 * stripped rather than rejected.
 *
 * The legacy key names are used literally here — this file is intentionally
 * excluded from the final `git grep` for AI/Ollama references.
 */

import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/db/database";
import { getSettings, saveSettings } from "@/db/repositories/settings";
import { exportAll, importAll } from "@/db/repositories/backup";

beforeEach(async () => {
  await db.settings.clear();
});

describe("parseSettings — legacy field stripping", () => {
  it("importAll succeeds when the bundle settings carry legacy AI fields", async () => {
    const legacyBundle = {
      exportedAt: new Date().toISOString(),
      version: 1,
      items: [],
      rawCaptures: [],
      routineCompletions: [],
      focusSessions: [],
      jobs: [],
      reminders: [],
      meals: [],
      settings: {
        id: "app",
        dayStart: "07:00",
        dayEnd: "22:00",
        defaultTaskDurationMin: 30,
        use12h: true,
        // Legacy AI fields that should be silently dropped:
        aiEnabled: true,
        ollamaBaseUrl: "http://127.0.0.1:11434",
        ollamaModel: "llama3.2",
      },
    };

    // Should not throw
    await importAll(legacyBundle);

    const stored = await db.settings.get("app");
    expect(stored).toBeDefined();
    // Legacy fields must have been stripped by ExportBundleSchema / SettingsSchema
    expect((stored as Record<string, unknown>)["aiEnabled"]).toBeUndefined();
    expect((stored as Record<string, unknown>)["ollamaBaseUrl"]).toBeUndefined();
    expect((stored as Record<string, unknown>)["ollamaModel"]).toBeUndefined();
    // Core fields must still be there
    expect(stored?.dayStart).toBe("07:00");
    expect(stored?.use12h).toBe(true);
  });

  it("getSettings strips legacy fields from an existing IndexedDB row", async () => {
    // Write a legacy row directly (bypassing the type system)
    await db.settings.put({
      id: "app",
      dayStart: "08:00",
      dayEnd: "21:00",
      defaultTaskDurationMin: 45,
      use12h: false,
      aiEnabled: false,
      ollamaBaseUrl: "http://127.0.0.1:11434",
      ollamaModel: "",
    } as unknown as import("@/lib/schemas").Settings);

    const settings = await getSettings();
    // Legacy fields must be absent from the returned Settings
    expect((settings as Record<string, unknown>)["aiEnabled"]).toBeUndefined();
    expect((settings as Record<string, unknown>)["ollamaBaseUrl"]).toBeUndefined();
    expect((settings as Record<string, unknown>)["ollamaModel"]).toBeUndefined();
    // Core fields must be preserved
    expect(settings.dayStart).toBe("08:00");
    expect(settings.use12h).toBe(false);
  });

  it("saveSettings persists a clean row with no legacy fields", async () => {
    // Seed a legacy row
    await db.settings.put({
      id: "app",
      dayStart: "07:00",
      dayEnd: "22:00",
      defaultTaskDurationMin: 30,
      use12h: true,
      aiEnabled: true,
      ollamaBaseUrl: "http://127.0.0.1:11434",
      ollamaModel: "qwen3:8b",
    } as unknown as import("@/lib/schemas").Settings);

    // A no-op patch triggers a re-write through parseSettings
    await saveSettings({});

    const stored = await db.settings.get("app");
    expect((stored as Record<string, unknown>)["aiEnabled"]).toBeUndefined();
    expect((stored as Record<string, unknown>)["ollamaBaseUrl"]).toBeUndefined();
    expect((stored as Record<string, unknown>)["ollamaModel"]).toBeUndefined();
    expect(stored?.dayStart).toBe("07:00");
  });

  it("exportAll strips legacy fields from the settings in the bundle", async () => {
    await db.settings.put({
      id: "app",
      dayStart: "07:00",
      dayEnd: "22:00",
      defaultTaskDurationMin: 30,
      use12h: true,
      aiEnabled: false,
      ollamaBaseUrl: "http://localhost:11434",
      ollamaModel: "phi3",
    } as unknown as import("@/lib/schemas").Settings);

    const bundle = await exportAll();
    expect(bundle.settings).toBeDefined();
    expect((bundle.settings as Record<string, unknown>)["aiEnabled"]).toBeUndefined();
    expect((bundle.settings as Record<string, unknown>)["ollamaBaseUrl"]).toBeUndefined();
    expect((bundle.settings as Record<string, unknown>)["ollamaModel"]).toBeUndefined();
    expect(bundle.settings?.dayStart).toBe("07:00");
  });
});
