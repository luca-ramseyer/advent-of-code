"use client";

import { fmtMs } from "@/lib/days";
import type { RunOutcome } from "@/lib/runner/client";
import type { PartName } from "@/lib/runner/protocol";


const STATUS_TEXT: Record<RunOutcome["status"], string> = { ok: "Done", error: "Error", timeout: "Timed out", stopped: "Stopped" };

export function RunOutput({ outcome, status, running }: { outcome: RunOutcome | null; status: string; running: boolean }) {
  return (
    <div data-testid="run-output">
      <p className="muted small" data-testid="run-status" style={{ margin: "0 0 8px" }}>
        {running ? status || "Running…" : outcome ? STATUS_TEXT[outcome.status] : "Not run yet"}
      </p>
      {outcome && (
        <>
          {(["part1", "part2"] as PartName[]).map((part) => {
            const r = outcome.results[part];
            return (
              <div className="result-row" key={part} data-testid={`result-${part}`}>
                <span className="muted">{part === "part1" ? "Part 1" : "Part 2"}</span>
                {!r ? (
                  <span className="muted">–</span>
                ) : "missing" in r ? (
                  <span className="muted">not defined</span>
                ) : "error" in r ? (
                  <span className="error">{r.error}</span>
                ) : (
                  <span className="result-value mono" data-testid={`value-${part}`}>
                    {r.value}
                  </span>
                )}
                <span className="mono muted" data-testid={`ms-${part}`}>
                  {r && "ms" in r ? fmtMs(r.ms) : ""}
                </span>
              </div>
            );
          })}
          {outcome.error && (
            <p className="error" data-testid="run-error">
              {outcome.error}
            </p>
          )}
          {outcome.logs.length > 0 && (
            <pre className="log mono" data-testid="run-logs">
              {outcome.logs.join("\n")}
            </pre>
          )}
        </>
      )}
    </div>
  );
}
