// Shared, dependency-free helpers for years, days, languages and repo paths.

export const LANGS = ["py", "ts"] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_LABEL: Record<Lang, string> = { py: "Python", ts: "TypeScript" };
export const LANG_FILE: Record<Lang, string> = { py: "solution.py", ts: "solution.ts" };

export const DEFAULT_YEAR = 2026;

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGS as readonly string[]).includes(v);
}

/** Parse a year from user input. Returns null when invalid. */
export function parseYear(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(String(v ?? ""));
  return Number.isInteger(n) && n >= 2015 && n <= 2100 ? n : null;
}

/** Parse a day (0 = template/demo day, 1..25 = puzzles). Accepts "5", "05", "day05". */
export function parseDay(v: unknown): number | null {
  const s = String(v ?? "").replace(/^day/, "");
  if (!/^\d{1,2}$/.test(s)) return null;
  const n = Number(s);
  return n >= 0 && n <= 25 ? n : null;
}

/** AoC 2025+ has 12 days, earlier years 25. */
export function daysInYear(year: number): number {
  return year >= 2025 ? 12 : 25;
}

export const pad = (day: number) => String(day).padStart(2, "0");

export const dayDir = (year: number, day: number) => `solutions/${year}/day${pad(day)}`;

export const aocUrl = (year: number, day: number) => `https://adventofcode.com/${year}/day/${day}`;

export const FILE_RE = /^solutions\/(\d{4})\/day(\d{2})\/(solution\.py|solution\.ts|notes\.md|timings\.json)$/;

export type PartTiming = { ms: number } | null;
export type LangTimings = { part1: PartTiming; part2: PartTiming; ranAt: string };
export type Timings = Partial<Record<Lang, LangTimings>>;

export const fmtMs = (ms: number) =>
  ms < 0.1 ? "<0.1 ms" : ms < 1000 ? `${ms.toFixed(ms < 10 ? 2 : 1)} ms` : `${(ms / 1000).toFixed(2)} s`;
