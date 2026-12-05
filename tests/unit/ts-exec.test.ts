import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compileTs, formatValue, loadModule, runPart } from "@/lib/runner/ts-exec";

const silent = { log() {}, info() {}, warn() {}, error() {}, debug() {} };

describe("ts runner", () => {
  it("strips types", () => {
    expect(compileTs("const x: number = 1;")).not.toContain(": number");
  });

  it("supports export function and export const, sync and async", async () => {
    const mod = loadModule(
      `export function part1(input: string): number { return input.length }
       export const part2 = async (input: string) => input.toUpperCase();`,
      silent,
    );
    expect(await runPart(mod, "part1", "abc")).toMatchObject({ value: "3" });
    expect(await runPart(mod, "part2", "abc")).toMatchObject({ value: "ABC" });
    const r = await runPart(mod, "part1", "abc");
    expect("ms" in r && r.ms >= 0).toBe(true);
  });

  it("reports missing parts and thrown errors", async () => {
    const mod = loadModule(`export function part1() { throw new Error("boom") }`, silent);
    expect(await runPart(mod, "part1", "")).toMatchObject({ error: expect.stringContaining("boom") });
    expect(await runPart(mod, "part2", "")).toEqual({ missing: true });
  });

  it("captures console output", () => {
    const logs: unknown[][] = [];
    loadModule(`console.log("hi", 1)`, { ...silent, log: (...a: unknown[]) => logs.push(a) });
    expect(logs).toEqual([["hi", 1]]);
  });

  it("rejects imports with a clear message", () => {
    expect(() => loadModule(`import fs from "fs"; export const part1 = () => fs`, silent)).toThrow(/not supported/);
  });

  it("formats values", () => {
    expect(formatValue(10n)).toBe("10");
    expect(formatValue([1, 2])).toBe("[1,2]");
    expect(formatValue(undefined)).toBe("undefined");
    expect(formatValue("x")).toBe("x");
  });

  it("runs the day00 template", async () => {
    const mod = loadModule(readFileSync("solutions/2026/day00/solution.ts", "utf8"), silent);
    expect(await runPart(mod, "part1", "ab\ncd\n")).toMatchObject({ value: "2" });
    expect(await runPart(mod, "part2", "ab\ncd\n")).toMatchObject({ value: "4" });
  });
});
