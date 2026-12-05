import { describe, expect, it } from "vitest";
import { parseDay, parseYear } from "@/lib/days";
import { MAX_CODE, parseInputBody, parseSaveBody } from "@/lib/validate";

describe("parsing", () => {
  it("parses years and days", () => {
    expect(parseYear("2026")).toBe(2026);
    expect(parseYear("1999")).toBeNull();
    expect(parseYear("../etc")).toBeNull();
    expect(parseDay("05")).toBe(5);
    expect(parseDay("day12")).toBe(12);
    expect(parseDay("0")).toBe(0);
    expect(parseDay("26")).toBeNull();
    expect(parseDay("1/../../x")).toBeNull();
  });

  it("validates save bodies", () => {
    expect(parseSaveBody(null).ok).toBe(false);
    expect(parseSaveBody({ year: 2026, day: 5, code: {} }).ok).toBe(false);
    expect(parseSaveBody({ year: 2026, day: 5, code: { py: 1 } }).ok).toBe(false);
    expect(parseSaveBody({ year: 2026, day: 5, code: { ts: "x".repeat(MAX_CODE + 1) } }).ok).toBe(false);
    const r = parseSaveBody({
      year: "2026",
      day: "5",
      code: { ts: "export const part1 = () => 1", rb: "ignored" },
      timings: { ts: { part1: { ms: 1.23456, result: "secret" }, part2: { ms: -1 } }, py: { part1: { ms: 3 } } },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.code).toEqual({ ts: "export const part1 = () => 1" });
    expect(r.value.timings.ts?.part1).toEqual({ ms: 1.235 });
    expect(r.value.timings.ts?.part2).toBeNull();
    expect(r.value.timings.py).toBeUndefined(); // no py code in this save
  });

  it("validates input bodies", () => {
    expect(parseInputBody({ year: 2026, day: 5, kind: "input", text: "1 2 3" }).ok).toBe(true);
    expect(parseInputBody({ year: 2026, day: 5, kind: "../x", text: "" }).ok).toBe(false);
    expect(parseInputBody({ year: 2026, day: 5, kind: "example", text: 5 }).ok).toBe(false);
  });
});
