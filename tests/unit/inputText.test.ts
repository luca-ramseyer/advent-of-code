import { describe, expect, it } from "vitest";
import { MAX_INPUT_BYTES, forRunner, inputStats, isTextFile, previewLines, readInputFile } from "@/lib/inputText";
import { parseInputBody } from "@/lib/validate";

describe("input helpers", () => {
  it("strips exactly one trailing newline for the runner", () => {
    expect(forRunner("a\nb\n")).toBe("a\nb");
    expect(forRunner("a\nb\r\n")).toBe("a\nb");
    expect(forRunner("a\n\n")).toBe("a\n");
    expect(forRunner("a")).toBe("a");
  });

  it("counts lines and bytes", () => {
    expect(inputStats("")).toEqual({ lines: 0, bytes: 0 });
    expect(inputStats("1\n2\n3\n")).toEqual({ lines: 3, bytes: 6 });
    expect(inputStats("é")).toEqual({ lines: 1, bytes: 2 });
  });

  it("previews the first lines", () => {
    expect(previewLines("1\n2\n3\n4\n5\n6\n7\n", 3)).toEqual(["1", "2", "3"]);
  });

  it("accepts text files only, within the size cap", async () => {
    expect(isTextFile({ name: "input.txt", type: "text/plain" })).toBe(true);
    expect(isTextFile({ name: "input", type: "" })).toBe(true);
    expect(isTextFile({ name: "photo.png", type: "image/png" })).toBe(false);
    expect(await readInputFile(new File(["1\n2\n"], "input.txt", { type: "text/plain" }))).toEqual({ ok: true, text: "1\n2\n" });
    const big = await readInputFile(new File(["x".repeat(MAX_INPUT_BYTES + 1)], "input.txt", { type: "text/plain" }));
    expect(big.ok).toBe(false);
    const bin = await readInputFile(new File(["a\u0000b"], "input.txt", { type: "text/plain" }));
    expect(bin.ok).toBe(false);
  });

  it("server rejects inputs over 2 MB", () => {
    expect(parseInputBody({ year: 2026, day: 5, kind: "input", text: "x".repeat(MAX_INPUT_BYTES + 1) }).ok).toBe(false);
    expect(parseInputBody({ year: 2026, day: 5, kind: "input", text: "x".repeat(MAX_INPUT_BYTES) }).ok).toBe(true);
  });
});
