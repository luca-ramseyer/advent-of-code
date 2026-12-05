"use client";

import MonacoEditor from "@monaco-editor/react";
import { Play, Save, Square } from "lucide-react";
import { useEffect, useState } from "react";
import { langsToSave } from "@/lib/saveSelection";
import { RunOutput } from "@/components/RunOutput";
import { forRunner } from "@/lib/inputText";
import { LANG_LABEL, LANGS, pad, type Lang, type LangTimings } from "@/lib/days";
import { runCode, stopRun, type RunOutcome } from "@/lib/runner/client";
import { RealInput } from "./RealInput";

type Kind = "input" | "example";
type Props = { year: number; day: number; saved: Record<Lang, string | null>; templates: Record<Lang, string> };

const MONACO_LANG: Record<Lang, string> = { py: "python", ts: "typescript" };
const localKey = (year: number, day: number, kind: Kind) => `aoc-input:${year}:${pad(day)}:${kind}`;

function lsGet(k: string) {
  try {
    return localStorage.getItem(k) ?? "";
  } catch {
    return "";
  }
}
function lsSet(k: string, v: string): boolean {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch {
    return false; // blocked or over quota
  }
}

export function Editor({ year, day, saved, templates }: Props) {
  const [lang, setLang] = useState<Lang>(saved.py === null && saved.ts !== null ? "ts" : "py");
  // Both language buffers live here, so switching never loses code.
  const [buffers, setBuffers] = useState<Record<Lang, string>>({ py: saved.py ?? templates.py, ts: saved.ts ?? templates.ts });
  const [savedCode, setSavedCode] = useState(saved);
  const [texts, setTexts] = useState<Record<Kind, string>>({ input: "", example: "" });
  const [runOn, setRunOn] = useState<Kind>("example");
  const [storage, setStorage] = useState<"loading" | "blob" | "local">("loading");
  const [inputMsg, setInputMsg] = useState("");
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [lastRun, setLastRun] = useState<Partial<Record<Lang, { code: string; timings: Omit<LangTimings, "ranAt"> }>>>({});
  const [saveMsg, setSaveMsg] = useState("");
  const [saving, setSaving] = useState(false);
  // Not rendered into the DOM, so reading the theme on the client cannot cause a hydration mismatch.
  const [theme] = useState(() => {
    if (typeof document === "undefined") return "vs-dark";
    const t = document.documentElement.dataset.theme;
    return (t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches) ? "vs-dark" : "light";
  });

  const dirty = LANGS.filter((l) => buffers[l] !== (savedCode[l] ?? templates[l]));

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/inputs?year=${year}&day=${day}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.storage === "blob") {
          setStorage("blob");
          setTexts({ input: d.input ?? "", example: d.example ?? "" });
          if (d.input) setRunOn("input");
        } else {
          setStorage("local");
          const input = lsGet(localKey(year, day, "input"));
          setTexts({ input, example: lsGet(localKey(year, day, "example")) });
          if (input) setRunOn("input");
          if (d.error) setInputMsg(d.error);
        }
      })
      .catch(() => !cancelled && setStorage("local"));
    return () => {
      cancelled = true;
    };
  }, [year, day]);

  useEffect(() => {
    if (!dirty.length) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty.length]);

  const saveInputs = async () => {
    setInputMsg("Saving…");
    if (storage === "local") {
      const ok = (Object.keys(texts) as Kind[]).map((k) => lsSet(localKey(year, day, k), texts[k])).every(Boolean);
      setInputMsg(ok ? "Saved in this browser" : "Browser storage refused it (too large or blocked); configure Blob storage");
      return;
    }
    const results = await Promise.all(
      (Object.keys(texts) as Kind[]).map((kind) =>
        fetch("/api/inputs", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ year, day, kind, text: texts[kind] }) }),
      ),
    );
    const failed = results.find((r) => !r.ok);
    setInputMsg(failed ? `Save failed: ${(await failed.json().catch(() => ({}))).error ?? failed.status}` : "Saved to private Blob storage");
  };

  const run = async () => {
    const code = buffers[lang];
    setRunning(true);
    setOutcome(null);
    setStatus("Running…");
    const res = await runCode(lang, { code, input: forRunner(texts[runOn]) }, { onEvent: (e) => e.type === "status" && setStatus(e.text) });
    setOutcome(res);
    setRunning(false);
    const ms = (p: "part1" | "part2") => {
      const r = res.results[p];
      return r && "ms" in r ? { ms: r.ms } : null;
    };
    // Only runs on the real input count as published timings.
    if (res.status === "ok" && runOn === "input") setLastRun((prev) => ({ ...prev, [lang]: { code, timings: { part1: ms("part1"), part2: ms("part2") } } }));
  };

  const save = async () => {
    const langs = langsToSave(buffers, savedCode, templates);
    if (!langs.length) {
      setSaveMsg("Nothing to save: no language differs from its saved version or the starter template.");
      return;
    }
    const code = Object.fromEntries(langs.map((l) => [l, buffers[l]]));
    const timings = Object.fromEntries(langs.filter((l) => lastRun[l]?.code === buffers[l]).map((l) => [l, lastRun[l]!.timings]));
    setSaving(true);
    setSaveMsg("Saving…");
    try {
      const res = await fetch("/api/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ year, day, code, timings }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      setSavedCode((prev) => ({ ...prev, ...code }));
      setSaveMsg(`Saved ${langs.map((l) => LANG_LABEL[l]).join(" + ")} to ${data.branch} (${String(data.commit?.sha).slice(0, 7)})`);
    } catch (e) {
      setSaveMsg(`Save failed: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="editor-shell">
      <div>
        <div className="toolbar">
          <div className="seg" role="group" aria-label="Language">
            {LANGS.map((l) => (
              <button key={l} aria-pressed={l === lang} onClick={() => setLang(l)}>
                {LANG_LABEL[l]}
                {dirty.includes(l) ? " •" : ""}
              </button>
            ))}
          </div>
          <div className="header-spacer" />
          {running ? (
            <button className="btn btn-danger" onClick={stopRun}>
              <Square size={16} strokeWidth={1.5} aria-hidden /> Stop
            </button>
          ) : (
            <button className="btn btn-primary" onClick={run}>
              <Play size={16} strokeWidth={1.5} aria-hidden /> Run
            </button>
          )}
          <button className="btn" onClick={save} disabled={saving}>
            <Save size={16} strokeWidth={1.5} aria-hidden /> Save
          </button>
        </div>
        <div className="monaco-box">
          <MonacoEditor
            path={`${year}-day${pad(day)}.${lang}`}
            language={MONACO_LANG[lang]}
            value={buffers[lang]}
            theme={theme}
            onChange={(v) => setBuffers((b) => ({ ...b, [lang]: v ?? "" }))}
            options={{ minimap: { enabled: false }, fontSize: 13, tabSize: lang === "py" ? 4 : 2, scrollBeyondLastLine: false, automaticLayout: true }}
          />
        </div>
        {saveMsg && (
          <p className="muted small" role="status">
            {saveMsg}
          </p>
        )}
      </div>

      <div>
        <section className="panel">
          <h2>Output</h2>
          <RunOutput outcome={outcome} status={status} running={running} />
        </section>

        <section className="panel">
          <h2>Input</h2>
          <div className="seg" role="group" aria-label="Run against">
            {(["example", "input"] as Kind[]).map((k) => (
              <button key={k} aria-pressed={runOn === k} onClick={() => setRunOn(k)}>
                Run on {k === "input" ? "real input" : "example"}
              </button>
            ))}
          </div>
          {storage === "local" && (
            <p className="notice" style={{ margin: "12px 0 0" }}>
              Local mode: no Blob storage configured, inputs are kept in this browser only
            </p>
          )}
          <label className="label" htmlFor="example">
            Example input
          </label>
          <textarea spellCheck={false} autoComplete="off" id="example" className="input" style={{ minHeight: 72 }} value={texts.example} onChange={(e) => setTexts((t) => ({ ...t, example: e.target.value }))} />
          <RealInput value={texts.input} onChange={(input) => setTexts((t) => ({ ...t, input }))} onLoaded={() => setRunOn("input")} />
          <div className="toolbar" style={{ marginTop: 8 }}>
            <button className="btn" onClick={saveInputs} disabled={storage === "loading"}>
              Save inputs
            </button>
            <span className="muted small" role="status">
              {inputMsg}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
