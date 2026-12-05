"use client";

import type { Lang } from "@/lib/days";
import type { PartName, PartResult, RunRequest, WorkerEvent } from "./protocol";

export type RunOutcome = {
  status: "ok" | "error" | "timeout" | "stopped";
  results: Partial<Record<PartName, PartResult>>;
  logs: string[];
  error?: string;
};

export const DEFAULT_TIMEOUT_MS = Number(process.env.NEXT_PUBLIC_RUN_TIMEOUT_MS) || 30_000;

const workers: Partial<Record<Lang, Worker>> = {};
let active: { lang: Lang; finish: (status: RunOutcome["status"], error?: string) => void } | null = null;

function getWorker(lang: Lang): Worker {
  // Python is only loaded when first used: the worker downloads Pyodide on its first run.
  workers[lang] ??=
    lang === "ts" ? new Worker(new URL("./ts.worker.ts", import.meta.url), { type: "module" }) : new Worker("/workers/py-worker.mjs", { type: "module" });
  return workers[lang]!;
}

function kill(lang: Lang) {
  workers[lang]?.terminate();
  delete workers[lang];
}

/** Terminate the running worker. The next run creates a fresh one. */
export function stopRun() {
  active?.finish("stopped", "Stopped by user");
}

export function isRunning() {
  return active !== null;
}

export function runCode(
  lang: Lang,
  req: RunRequest,
  opts: { timeoutMs?: number; onEvent?: (e: WorkerEvent) => void } = {},
): Promise<RunOutcome> {
  if (active) stopRun();
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const outcome: RunOutcome = { status: "ok", results: {}, logs: [] };
  const worker = getWorker(lang);

  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (status: RunOutcome["status"], error?: string) => {
      if (active?.finish !== finish) return;
      active = null;
      clearTimeout(timer);
      worker.onmessage = worker.onerror = null;
      if (status === "timeout" || status === "stopped") kill(lang);
      resolve({ ...outcome, status, error: error ?? outcome.error });
    };
    active = { lang, finish };

    worker.onmessage = (ev: MessageEvent<WorkerEvent>) => {
      const e = ev.data;
      opts.onEvent?.(e);
      if (e.type === "started") {
        // The timeout covers user code only, not the one-time Pyodide download.
        timer = setTimeout(() => finish("timeout", `Timed out after ${timeoutMs / 1000}s, worker terminated`), timeoutMs);
      } else if (e.type === "log") outcome.logs.push(e.text);
      else if (e.type === "result") outcome.results[e.part] = e.result;
      else if (e.type === "error") {
        outcome.status = "error";
        outcome.error = e.message;
      } else if (e.type === "done") finish(outcome.status);
    };
    worker.onerror = (ev) => {
      ev.preventDefault();
      kill(lang);
      finish("error", ev.message || "Worker crashed");
    };
    worker.postMessage(req);
  });
}
