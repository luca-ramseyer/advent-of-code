// Puzzle-input helpers shared by the editor and the inputs API. Pure, unit tested.

export const MAX_INPUT_BYTES = 2 * 1024 * 1024;

export const byteLength = (text: string) => new TextEncoder().encode(text).length;

/** The stored copy stays raw; the runner gets it with one trailing newline removed. */
export const forRunner = (text: string) => text.replace(/\r?\n$/, "");

export function inputStats(text: string): { lines: number; bytes: number } {
  const body = forRunner(text);
  return { lines: body === "" ? 0 : body.split(/\r?\n/).length, bytes: byteLength(text) };
}

export function previewLines(text: string, n = 5): string[] {
  return forRunner(text).split(/\r?\n/, n);
}

export const fmtBytes = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1024 / 1024).toFixed(2)} MB`);

/** Accept .txt and anything the browser reports as text (or with no type, e.g. "input"). */
export function isTextFile(file: { name: string; type: string }): boolean {
  return file.type === "" || file.type.startsWith("text/") || /\.(txt|in|dat|csv|md)$/i.test(file.name);
}

/** Validate and read an uploaded file client-side. */
export async function readInputFile(file: File): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  if (!isTextFile(file)) return { ok: false, error: `${file.name} does not look like a text file` };
  if (file.size > MAX_INPUT_BYTES) return { ok: false, error: `${file.name} is ${fmtBytes(file.size)}, the limit is ${fmtBytes(MAX_INPUT_BYTES)}` };
  const text = await file.text();
  if (text.includes("\u0000")) return { ok: false, error: `${file.name} looks binary, not text` };
  return { ok: true, text };
}
