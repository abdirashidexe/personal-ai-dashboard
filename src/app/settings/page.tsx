"use client";

import { useState, useRef } from "react";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { Download, Upload, Trash2 } from "lucide-react";
import { SITE_ICONS, SITE_ICON_NAMES, DEFAULT_SITE_ICON } from "@/lib/siteIcons";
import { useSettings } from "@/db/hooks";
import { saveSettings } from "@/db/repositories/settings";
import { exportAll, importAll, clearAll } from "@/db/repositories/backup";
import type { Settings } from "@/lib/schemas";
import { PageHeader } from "@/components/PageHeader";
import { Starburst } from "@/components/retro/shapes";
import { applyStyle, storeStyle, type SiteStyle } from "@/lib/theme";

// ---------------------------------------------------------------------------
// Site-style store (mirrors ThemeToggle's useSyncExternalStore pattern)
// ---------------------------------------------------------------------------
function subscribeStyle(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-style"],
  });
  return () => observer.disconnect();
}
const getStyleSnapshot = (): SiteStyle =>
  document.documentElement.dataset.style === "minimal" ? "minimal" : "midcentury";
const getStyleServerSnapshot = (): SiteStyle => "midcentury";

export default function SettingsPage() {
  const settings = useSettings();
  const fileRef = useRef<HTMLInputElement>(null);
  const siteStyle = useSyncExternalStore(subscribeStyle, getStyleSnapshot, getStyleServerSnapshot);

  function handleStyleChange(style: SiteStyle) {
    storeStyle(style);
    applyStyle(style);
  }

  const [importError, setImportError] = useState<string | null>(null);
  const [importOk, setImportOk] = useState(false);
  const [clearInput, setClearInput] = useState("");
  const [clearError, setClearError] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  async function handleChange(patch: Partial<Omit<Settings, "id">>) {
    await saveSettings(patch);
  }

  async function handleExport() {
    const bundle = await exportAll();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `organiser-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    setImportError(null);
    setImportOk(false);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      await importAll(json);
      setImportOk(true);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Import failed");
    }
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleClearAll() {
    if (clearInput !== "DELETE") {
      setClearError('Type DELETE (all caps) to confirm');
      return;
    }
    await clearAll();
    setClearInput("");
    setCleared(true);
  }

  return (
    <div>
      <PageHeader
        title="Settings"
        eyebrow="Knobs & dials"
        subtitle="Preferences and data management."
      />

      {/* Preferences */}
      <div className="card pop-teal mb-8 p-6">
        <h2 className="mb-5 font-display text-2xl font-bold text-ink">Preferences</h2>

        <div className="space-y-5">
          {/* Site style */}
          <div>
            <label className="label mb-2">Site style</label>
            <p className="mb-3 text-xs text-muted">Switch between the two visual styles. The light/dark toggle works in both.</p>
            <div className="flex gap-3">
              {(
                [
                  { value: "midcentury", label: "Mid-Century Modern", desc: "Warm palette, cut-paper cards, starbursts" },
                  { value: "minimal", label: "Minimal", desc: "Flat, neutral, gets out of the way" },
                ] as { value: SiteStyle; label: string; desc: string }[]
              ).map(({ value, label, desc }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => handleStyleChange(value)}
                  aria-pressed={siteStyle === value}
                  className={[
                    "btn flex-1 flex-col items-start gap-0.5 normal-case tracking-normal text-sm font-medium py-3 px-4",
                    siteStyle === value ? "btn-primary" : "btn-secondary",
                  ].join(" ")}
                >
                  <span className="font-semibold">{label}</span>
                  <span className="text-[0.72rem] opacity-70 font-normal">{desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Your name */}
          <div>
            <label className="label">Your name</label>
            <input
              type="text"
              placeholder="e.g. Alex"
              value={settings.userName ?? ""}
              onChange={(e) => handleChange({ userName: e.target.value })}
              className="field"
            />
            <p className="mt-1 text-xs text-muted">Used in the greeting on the Today page.</p>
          </div>

          {/* Day start / end */}
          <div className="flex gap-4">
            <div className="flex-1">
              <label className="label">Day starts</label>
              <input
                type="time"
                value={settings.dayStart}
                onChange={(e) => handleChange({ dayStart: e.target.value })}
                className="field"
              />
            </div>
            <div className="flex-1">
              <label className="label">Day ends</label>
              <input
                type="time"
                value={settings.dayEnd}
                onChange={(e) => handleChange({ dayEnd: e.target.value })}
                className="field"
              />
            </div>
          </div>

          {/* Default task duration */}
          <div>
            <label className="label">
              Default task duration (minutes)
            </label>
            <input
              type="number"
              min={5}
              step={5}
              value={settings.defaultTaskDurationMin}
              onChange={(e) =>
                handleChange({ defaultTaskDurationMin: parseInt(e.target.value, 10) })
              }
              className="field"
            />
          </div>

          {/* Site icon */}
          <div>
            <label className="label mb-2">Site icon</label>
            <p className="mb-3 text-xs text-muted">The icon shown in the top-left logo.</p>
            <div className="grid grid-cols-6 gap-2">
              {SITE_ICON_NAMES.map((name) => {
                const Icon = SITE_ICONS[name];
                const active = (settings.siteIcon ?? DEFAULT_SITE_ICON) === name;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleChange({ siteIcon: name })}
                    aria-pressed={active}
                    title={name}
                    className={[
                      "flex flex-col items-center gap-1.5 rounded-xl border-2 py-2.5 px-1 text-[0.58rem] font-semibold uppercase tracking-wider transition-colors",
                      active
                        ? "border-outline bg-ink text-paper shadow-[2px_2px_0_0_var(--teal)]"
                        : "border-transparent bg-sunk text-muted hover:bg-mustard/25 hover:text-ink",
                    ].join(" ")}
                  >
                    <Icon size={18} />
                    {name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 12/24h clock */}
          <div>
            <label className="label mb-2">Clock format</label>
            <div className="flex gap-3">
              {[
                { label: "12-hour (1:00 PM)", value: true },
                { label: "24-hour (13:00)", value: false },
              ].map(({ label, value }) => (
                <button
                  key={String(value)}
                  onClick={() => handleChange({ use12h: value })}
                  aria-pressed={settings.use12h === value}
                  className={[
                    "btn flex-1 normal-case tracking-normal text-sm font-medium",
                    settings.use12h === value ? "btn-primary" : "btn-secondary",
                  ].join(" ")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Data management */}
      <div className="card pop-olive mb-8 p-6">
        <h2 className="mb-5 font-display text-2xl font-bold text-ink">Data</h2>

        <div className="space-y-5">
          {/* Export */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[0.95rem] font-medium text-ink">Export</p>
              <p className="text-xs text-muted">Download all data as JSON</p>
            </div>
            <button
              onClick={handleExport}
              className="btn btn-secondary"
            >
              <Download size={14} /> Export JSON
            </button>
          </div>

          {/* Import */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[0.95rem] font-medium text-ink">Import</p>
              <p className="text-xs text-muted">Replace all data from a JSON export</p>
            </div>
            <div>
              <input
                ref={fileRef}
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
              />
              <button
                onClick={() => fileRef.current?.click()}
                className="btn btn-secondary"
              >
                <Upload size={14} /> Import JSON
              </button>
            </div>
          </div>
          {importError && (
            <p className="text-xs font-medium text-danger">{importError}</p>
          )}
          {importOk && (
            <p className="text-xs font-medium text-teal">Import successful.</p>
          )}
        </div>
      </div>

      {/* Danger zone */}
      <div
        className="card card-tint pop-danger p-6"
        style={{ "--tint": "var(--danger)" } as React.CSSProperties}
      >
        <h2 className="mb-4 flex items-center gap-2 font-display text-2xl font-bold text-danger">
          <Starburst size={18} rays={8} className="decor" />
          Danger zone
        </h2>

        {cleared ? (
          <p className="text-sm text-muted">All data cleared.</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-ink">
              Clear all data permanently. Type{" "}
              <code className="rounded border border-line bg-sunk px-1.5 py-0.5 font-mono text-xs">DELETE</code> to
              confirm.
            </p>
            <div className="flex gap-3">
              <input
                type="text"
                value={clearInput}
                onChange={(e) => { setClearInput(e.target.value); setClearError(null); }}
                placeholder="Type DELETE"
                className="field flex-1 [--field-pop:var(--danger)]"
              />
              <button
                onClick={handleClearAll}
                className="btn btn-danger"
              >
                <Trash2 size={14} /> Clear all
              </button>
            </div>
            {clearError && <p className="text-xs font-medium text-danger">{clearError}</p>}
          </div>
        )}
      </div>

      <div className="mt-8">
        <Link href="/" className="btn btn-ghost -ml-3">
          ← Back to Today
        </Link>
      </div>
    </div>
  );
}
