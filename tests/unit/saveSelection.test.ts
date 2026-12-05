import { describe, expect, it } from "vitest";
import { langsToSave } from "@/lib/saveSelection";
import { TEMPLATES } from "@/lib/templates";

const none = { py: null, ts: null };
describe("langsToSave", () => {
  it("untouched starters save nothing", () => {
    expect(langsToSave({ ...TEMPLATES }, none, TEMPLATES)).toEqual([]);
  });
  it("editing TypeScript only saves TypeScript, never Python", () => {
    expect(langsToSave({ py: TEMPLATES.py, ts: "export const a = 1;" }, none, TEMPLATES)).toEqual(["ts"]);
  });
  it("buffer equal to the saved file is skipped", () => {
    expect(langsToSave({ py: "x = 1", ts: "export const a = 1;" }, { py: "x = 1", ts: null }, TEMPLATES)).toEqual(["ts"]);
  });
  it("both edited saves both; both unchanged saves none", () => {
    expect(langsToSave({ py: "a", ts: "b" }, none, TEMPLATES)).toEqual(["py", "ts"]);
    expect(langsToSave({ py: "a", ts: "b" }, { py: "a", ts: "b" }, TEMPLATES)).toEqual([]);
  });
});
