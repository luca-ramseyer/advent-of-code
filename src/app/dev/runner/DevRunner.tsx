"use client";

import { useState } from "react";
import { RunOutput } from "@/components/RunOutput";
import { LANG_LABEL, LANGS, type Lang } from "@/lib/days";
import { runCode, stopRun, type RunOutcome } from "@/lib/runner/client";

export function DevRunner({ timeoutMs }: { timeoutMs?: number }) {
  const [lang, setLang] = useState<Lang>("ts");
  const [code, setCode] = useState("");
  const [input, setInput] = useState("");
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);

  const run = async () => {
    setRunning(true);
    setOutcome(null);
    setStatus("Running…");
    const res = await runCode(lang, { code, input }, { timeoutMs, onEvent: (e) => e.type === "status" && setStatus(e.text) });
    setOutcome(res);
    setRunning(false);
  };

  return (
    <div className="panel">
      <div className="toolbar">
        <div className="seg" role="group" aria-label="Language">
          {LANGS.map((l) => (
            <button key={l} aria-pressed={l === lang} onClick={() => setLang(l)} data-testid={`lang-${l}`}>
              {LANG_LABEL[l]}
            </button>
          ))}
        </div>
        <button className="btn btn-primary" onClick={run} disabled={running} data-testid="run">
          Run
        </button>
        <button className="btn btn-danger" onClick={stopRun} disabled={!running} data-testid="stop">
          Stop
        </button>
      </div>
      <label className="label" htmlFor="code">
        Code
      </label>
      <textarea spellCheck={false} autoComplete="off" id="code" className="input" data-testid="code" value={code} onChange={(e) => setCode(e.target.value)} />
      <label className="label" htmlFor="input">
        Input
      </label>
      <textarea spellCheck={false} autoComplete="off" id="input" className="input" data-testid="input" value={input} onChange={(e) => setInput(e.target.value)} />
      <div style={{ marginTop: 16 }}>
        <RunOutput outcome={outcome} status={status} running={running} />
      </div>
    </div>
  );
}
