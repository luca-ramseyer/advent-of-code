import type { RunRequest, WorkerEvent } from "./protocol";
import { formatValue, loadModule, runPart } from "./ts-exec";

const post = (e: WorkerEvent) => self.postMessage(e);
const log = (...args: unknown[]) => post({ type: "log", text: args.map(formatValue).join(" ") });
const consoleImpl = { log, info: log, warn: log, error: log, debug: log };

self.onmessage = async (e: MessageEvent<RunRequest>) => {
  const { code, input } = e.data;
  post({ type: "started" });
  try {
    const mod = loadModule(code, consoleImpl);
    for (const part of ["part1", "part2"] as const) {
      post({ type: "result", part, result: await runPart(mod, part, input) });
    }
  } catch (err) {
    post({ type: "error", message: err instanceof Error ? err.message : String(err) });
  }
  post({ type: "done" });
};
