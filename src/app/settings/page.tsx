"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { Download, Upload, Trash2, Cpu, CheckCircle, XCircle, AlertCircle, Loader } from "lucide-react";
import { SITE_ICONS, SITE_ICON_NAMES, DEFAULT_SITE_ICON } from "@/lib/siteIcons";
import { useSettings } from "@/db/hooks";
import { saveSettings } from "@/db/repositories/settings";
import { exportAll, importAll, clearAll } from "@/db/repositories/backup";
import type { Settings } from "@/lib/schemas";
import { PageHeader } from "@/components/PageHeader";
import { Starburst } from "@/components/retro/shapes";
import { validateBaseUrl } from "@/lib/ai/baseUrl";
import { testConnection } from "@/lib/ai/ollama";
import type { ConnectionTestResult } from "@/lib/ai/ollama";

export default function SettingsPage() {
  const settings = useSettings();
  const fileRef = useRef<HTMLInputElement>(null);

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

      {/* Local AI */}
      <LocalAiCard settings={settings} onSave={handleChange} />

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
          <Starburst size={18} rays={8} />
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

// ---- Local AI card ----

function LocalAiCard({
  settings,
  onSave,
}: {
  settings: Settings;
  onSave: (patch: Partial<Omit<Settings, "id">>) => Promise<void>;
}) {
  const aiEnabled = settings.aiEnabled ?? false;
  const baseUrl = settings.ollamaBaseUrl ?? "http://127.0.0.1:11434";
  const model = settings.ollamaModel ?? "";

  const [urlDraft, setUrlDraft] = useState(baseUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [modelDraft, setModelDraft] = useState(model);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);

  function handleUrlChange(value: string) {
    setUrlDraft(value);
    setUrlError(null);
    setTestResult(null);
  }

  async function handleUrlBlur() {
    const v = validateBaseUrl(urlDraft);
    if (!v.ok) {
      setUrlError(v.reason);
      return;
    }
    setUrlError(null);
    if (v.origin !== baseUrl) {
      await onSave({ ollamaBaseUrl: v.origin });
    }
  }

  async function handleModelChange(value: string) {
    setModelDraft(value);
    setTestResult(null);
    await onSave({ ollamaModel: value });
  }

  async function handleTest() {
    const v = validateBaseUrl(urlDraft);
    if (!v.ok) {
      setUrlError(v.reason);
      return;
    }
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testConnection(v.origin, modelDraft);
      setTestResult(result);
      // If test returned models and none is selected, leave model blank.
    } finally {
      setTesting(false);
    }
  }

  async function handleToggle() {
    await onSave({ aiEnabled: !aiEnabled });
  }

  const urlValid = !urlError && validateBaseUrl(urlDraft).ok;

  return (
    <div className="card pop-teal mb-8 p-6">
      <div className="mb-5 flex items-center gap-3">
        <Cpu size={20} className="text-teal shrink-0" />
        <h2 className="font-display text-2xl font-bold text-ink">Local AI</h2>
        <span className="ml-auto">
          <button
            onClick={handleToggle}
            aria-pressed={aiEnabled}
            className={[
              "relative inline-flex h-6 w-11 items-center rounded-full border-2 border-outline transition-colors",
              aiEnabled ? "bg-teal" : "bg-line",
            ].join(" ")}
            title={aiEnabled ? "Disable AI organisation" : "Enable AI organisation"}
          >
            <span
              className={[
                "inline-block size-4 rounded-full bg-white shadow transition-transform",
                aiEnabled ? "translate-x-5" : "translate-x-0.5",
              ].join(" ")}
            />
          </button>
        </span>
      </div>

      <p className="mb-5 text-sm text-muted">
        When enabled, your text is sent to a{" "}
        <strong className="font-semibold text-ink">locally running Ollama instance</strong>{" "}
        for organisation. Nothing leaves your computer. Requires Ollama to be installed and running.
      </p>

      <div className="space-y-5">
        {/* Base URL */}
        <div>
          <label className="label">Ollama base URL</label>
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => handleUrlChange(e.target.value)}
            onBlur={handleUrlBlur}
            placeholder="http://127.0.0.1:11434"
            className="field font-mono text-sm"
            disabled={!aiEnabled}
          />
          {urlError && (
            <p className="mt-1 text-xs font-medium text-danger">{urlError}</p>
          )}
        </div>

        {/* Model */}
        <div>
          <label className="label">Model</label>
          {testResult?.models && testResult.models.length > 0 ? (
            <select
              value={modelDraft}
              onChange={(e) => handleModelChange(e.target.value)}
              className="field"
              disabled={!aiEnabled}
            >
              <option value="">— select a model —</option>
              {testResult.models.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={modelDraft}
              onChange={(e) => handleModelChange(e.target.value)}
              placeholder="e.g. llama3.2 (run Test connection to list installed models)"
              className="field font-mono text-sm"
              disabled={!aiEnabled}
            />
          )}
        </div>

        {/* Test connection */}
        <div className="flex items-center gap-3">
          <button
            onClick={handleTest}
            disabled={testing || !urlValid || !aiEnabled}
            className="btn btn-secondary"
          >
            {testing ? (
              <>
                <Loader size={14} className="animate-spin" /> Testing…
              </>
            ) : (
              "Test connection"
            )}
          </button>
          {testResult && <ConnectionBadge result={testResult} model={modelDraft} />}
        </div>

        {/* Help panel on failure */}
        {testResult && testResult.state !== "connected" && (
          <OllamaHelpPanel />
        )}
      </div>
    </div>
  );
}

function ConnectionBadge({
  result,
  model,
}: {
  result: ConnectionTestResult;
  model: string;
}) {
  if (result.state === "connected") {
    return (
      <span className="flex items-center gap-1.5 text-sm font-medium text-teal">
        <CheckCircle size={15} />
        Connected
        {model && <span className="font-normal text-muted">· {model}</span>}
      </span>
    );
  }
  if (result.state === "model-missing") {
    return (
      <span className="flex items-center gap-1.5 text-sm font-medium text-rust-deep">
        <AlertCircle size={15} />
        Model <span className="font-mono">{model}</span> not installed
        {result.models.length > 0 && (
          <span className="font-normal text-muted">
            (installed: {result.models.join(", ")})
          </span>
        )}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-sm font-medium text-danger">
      <XCircle size={15} />
      Not reachable
    </span>
  );
}

function OllamaHelpPanel() {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://your-site.example.com";
  return (
    <div className="rounded-2xl border-2 border-outline bg-sunk p-4 text-sm">
      <p className="mb-3 font-semibold text-ink">Troubleshooting</p>
      <ol className="list-decimal space-y-3 pl-4 text-muted">
        <li>
          Make sure Ollama is running. You can start it with{" "}
          <code className="rounded bg-line px-1 font-mono text-xs">ollama serve</code>{" "}
          or by launching the Ollama app.
        </li>
        <li>
          Allow this site to call Ollama by setting the{" "}
          <code className="rounded bg-line px-1 font-mono text-xs">OLLAMA_ORIGINS</code> environment
          variable to exactly:
          <pre className="mt-1.5 select-all rounded bg-card px-2 py-1 font-mono text-xs text-ink">
            {origin}
          </pre>
          Then <strong>fully quit Ollama</strong> from the system tray and restart it.
          Setting <code className="rounded bg-line px-1 font-mono text-xs">OLLAMA_ORIGINS=*</code>{" "}
          works but allows any website to access your local models — only use{" "}
          <code className="rounded bg-line px-1 font-mono text-xs">*</code> for quick local testing,
          never on a shared computer.
        </li>
        <li>
          If your browser shows a prompt asking for permission to access local network resources,
          accept it.
        </li>
      </ol>
    </div>
  );
}
