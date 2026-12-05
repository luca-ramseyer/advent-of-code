import { describe, expect, it } from "vitest";
import { extractWebArchive, decodeEntities, unwrapHtml } from "@/lib/webarchive";
import { inputStats, isTextFile, previewLines, readInputFile } from "@/lib/inputText";
import { BINARY_WEBARCHIVE, FIXTURE_LINES, FIXTURE_TEXT, XML_WEBARCHIVE } from "./webarchive.fixture";

describe("webarchive input", () => {
  it("unwraps a binary plist (bplist00) to the exact text, entities decoded", () => {
    expect(new TextDecoder().decode(BINARY_WEBARCHIVE.subarray(0, 8))).toBe("bplist00");
    expect(extractWebArchive(BINARY_WEBARCHIVE)).toEqual({ ok: true, text: FIXTURE_TEXT });
    expect(FIXTURE_TEXT).toContain('<0> & "q"');
  });

  it("unwraps an XML plist the same way", () => {
    expect(extractWebArchive(XML_WEBARCHIVE)).toEqual({ ok: true, text: FIXTURE_TEXT });
  });

  it("reports lines and preview like a plain upload", () => {
    const r = extractWebArchive(BINARY_WEBARCHIVE);
    if (!r.ok) throw new Error(r.error);
    expect(inputStats(r.text).lines).toBe(FIXTURE_LINES);
    expect(previewLines(r.text, 2)).toEqual(["588", "961"]);
  });

  it("readInputFile detects by extension and by magic (no extension, no type)", async () => {
    for (const f of [
      new File([BINARY_WEBARCHIVE as BlobPart], "input.webarchive"),
      new File([BINARY_WEBARCHIVE as BlobPart], "input"),
      new File([XML_WEBARCHIVE as BlobPart], "input.webarchive", { type: "application/x-webarchive" }),
    ]) {
      expect(await readInputFile(f)).toMatchObject({ ok: true, text: FIXTURE_TEXT, fromWebArchive: true });
    }
    expect(isTextFile({ name: "x.webarchive", type: "" })).toBe(true);
  });

  it("gives clear errors", async () => {
    expect(extractWebArchive(new TextEncoder().encode("hello"))).toMatchObject({ ok: false, error: expect.stringContaining("not a web archive") });
    expect(extractWebArchive(BINARY_WEBARCHIVE.subarray(0, 40))).toMatchObject({ ok: false, error: expect.stringContaining("could not read") });
    expect(await readInputFile(new File(["junk"], "input.webarchive"))).toMatchObject({ ok: false, error: expect.stringContaining("input.webarchive: not a web archive") });
    expect(await readInputFile(new File(["1\n2\n"], "input.txt", { type: "text/plain" }))).toEqual({ ok: true, text: "1\n2\n" });
  });

  it("unwrapHtml / decodeEntities", () => {
    expect(unwrapHtml("<html><body><PRE class=x>a&lt;b\n&#65;&#x42;</pre></body></html>")).toBe("a<b\nAB");
    expect(unwrapHtml("plain\ntext")).toBe("plain\ntext");
    expect(() => unwrapHtml("<html><body>no pre</body></html>")).toThrow(/without a <pre>/);
    expect(decodeEntities("&amp;lt; &unknown;")).toBe("&lt; &unknown;");
  });
});
