import { transform } from "sucrase";
import type { PartName, PartResult } from "./protocol";

type Exports = Record<string, unknown>;
type ConsoleLike = Pick<Console, "log" | "info" | "warn" | "error" | "debug">;

/** Strip types and turn ES module syntax into CommonJS so we can eval it. */
export function compileTs(code: string): string {
  return transform(code, { transforms: ["typescript", "imports"], production: true }).code;
}

/** Evaluate TS source and return its exports (supports `export function` and `export const`). */
export function loadModule(code: string, consoleImpl: ConsoleLike = console): Exports {
  const js = compileTs(code);
  const mod = { exports: {} as Exports };
  const require = (name: string) => {
    throw new Error(`import of "${name}" is not supported in the browser runner`);
  };
  new Function("exports", "require", "module", "console", js)(mod.exports, require, mod, consoleImpl);
  return mod.exports;
}

export function formatValue(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "bigint") return v.toString();
  if (v === undefined) return "undefined";
  try {
    return JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x)) ?? String(v);
  } catch {
    return String(v);
  }
}

/** Call one part (sync or async) and time it. */
export async function runPart(mod: Exports, part: PartName, input: string): Promise<PartResult> {
  const fn = mod[part];
  if (typeof fn !== "function") return { missing: true };
  const t0 = performance.now();
  try {
    const value = await fn(input);
    return { value: formatValue(value), ms: performance.now() - t0 };
  } catch (e) {
    return { error: e instanceof Error ? (e.stack ?? e.message) : String(e) };
  }
}
