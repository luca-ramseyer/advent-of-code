// Request-body validation for the owner API routes (trust boundary). Pure, unit tested.
import { MAX_INPUT_BYTES, byteLength } from "./inputText";
import { LANGS, parseDay, parseYear, type Lang, type LangTimings, type PartTiming, type Timings } from "./days";

export const MAX_CODE = 200_000;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type SaveBody = { year: number; day: number; code: Partial<Record<Lang, string>>; timings: Timings };

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

function part(v: unknown): PartTiming {
  const o = obj(v);
  return o && typeof o.ms === "number" && Number.isFinite(o.ms) && o.ms >= 0 ? { ms: Math.round(o.ms * 1000) / 1000 } : null;
}

export function parseSaveBody(body: unknown): Result<SaveBody> {
  const b = obj(body);
  if (!b) return { ok: false, error: "Body must be a JSON object" };
  const year = parseYear(b.year);
  const day = parseDay(b.day);
  if (year === null || day === null) return { ok: false, error: "Invalid year or day" };
  const codeIn = obj(b.code) ?? {};
  const code: SaveBody["code"] = {};
  for (const l of LANGS) {
    const c = codeIn[l];
    if (c === undefined) continue;
    if (typeof c !== "string" || c.length > MAX_CODE) return { ok: false, error: `Invalid ${l} code` };
    code[l] = c;
  }
  if (!Object.keys(code).length) return { ok: false, error: "Nothing to save" };
  const timingsIn = obj(b.timings) ?? {};
  const timings: Timings = {};
  for (const l of LANGS) {
    const t = obj(timingsIn[l]);
    if (!t || !code[l]) continue; // only record timings for code saved in this commit
    const lt: LangTimings = { part1: part(t.part1), part2: part(t.part2), ranAt: new Date().toISOString() };
    if (lt.part1 || lt.part2) timings[l] = lt;
  }
  return { ok: true, value: { year, day, code, timings } };
}

export type InputKind = "input" | "example";
export type InputBody = { year: number; day: number; kind: InputKind; text: string };

export function parseInputBody(body: unknown): Result<InputBody> {
  const b = obj(body);
  if (!b) return { ok: false, error: "Body must be a JSON object" };
  const year = parseYear(b.year);
  const day = parseDay(b.day);
  if (year === null || day === null) return { ok: false, error: "Invalid year or day" };
  if (b.kind !== "input" && b.kind !== "example") return { ok: false, error: "kind must be input or example" };
  if (typeof b.text !== "string") return { ok: false, error: "Invalid text" };
  if (byteLength(b.text) > MAX_INPUT_BYTES) return { ok: false, error: "Input is larger than 2 MB" };
  return { ok: true, value: { year, day, kind: b.kind, text: b.text } };
}
