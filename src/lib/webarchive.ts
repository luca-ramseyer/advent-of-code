// Safari "Save as" often produces a .webarchive (a binary or XML plist) whose main resource is an
// HTML page wrapping the text in <pre>. This unwraps it to the plain text. Pure, no DOM needed.

type PV = null | boolean | number | string | Uint8Array | PV[] | { [k: string]: PV };

const BPLIST_MAGIC = "bplist00";

export function isBinaryPlist(bytes: Uint8Array): boolean {
  return bytes.length >= 8 && BPLIST_MAGIC.split("").every((c, i) => bytes[i] === c.charCodeAt(0));
}

export function looksLikeXmlPlist(bytes: Uint8Array): boolean {
  const head = new TextDecoder("utf-8").decode(bytes.subarray(0, 512));
  return /<\?xml[\s\S]*<plist|<plist/i.test(head);
}

/** Binary plist (bplist00) reader: the subset Safari uses plus the rest of the scalar types. */
export function parseBinaryPlist(b: Uint8Array): PV {
  if (b.length < 8 + 32 || !isBinaryPlist(b)) throw new Error("not a binary plist");
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const t = b.length - 32;
  const offSize = dv.getUint8(t + 6);
  const refSize = dv.getUint8(t + 7);
  const count = Number(dv.getBigUint64(t + 8));
  const top = Number(dv.getBigUint64(t + 16));
  const tableAt = Number(dv.getBigUint64(t + 24));
  if (!offSize || !refSize || tableAt + count * offSize > t) throw new Error("corrupt binary plist trailer");

  const uint = (at: number, n: number) => {
    if (at + n > b.length) throw new Error("corrupt binary plist (out of range)");
    let v = 0;
    for (let i = 0; i < n; i++) v = v * 256 + b[at + i];
    return v;
  };
  const offset = (i: number) => {
    if (i >= count) throw new Error("corrupt binary plist (bad object reference)");
    return uint(tableAt + i * offSize, offSize);
  };
  const lenAt = (pos: number, low: number): [number, number] => {
    if (low !== 0xf) return [low, pos + 1];
    const n = 1 << (b[pos + 1] & 0xf);
    return [uint(pos + 2, n), pos + 2 + n];
  };

  const depthCap = 64;
  const read = (i: number, depth: number): PV => {
    if (depth > depthCap) throw new Error("corrupt binary plist (too deep)");
    const pos = offset(i);
    const marker = b[pos];
    const hi = marker >> 4;
    const low = marker & 0xf;
    switch (hi) {
      case 0x0:
        return low === 8 ? false : low === 9 ? true : null;
      case 0x1:
        return uint(pos + 1, 1 << low);
      case 0x2:
        return low === 3 ? dv.getFloat64(pos + 1) : dv.getFloat32(pos + 1);
      case 0x3:
        return dv.getFloat64(pos + 1);
      case 0x4: {
        const [n, s] = lenAt(pos, low);
        return b.slice(s, s + n);
      }
      case 0x5: {
        const [n, s] = lenAt(pos, low);
        return new TextDecoder("latin1").decode(b.subarray(s, s + n));
      }
      case 0x6: {
        const [n, s] = lenAt(pos, low);
        return new TextDecoder("utf-16be").decode(b.subarray(s, s + n * 2));
      }
      case 0x8:
        return uint(pos + 1, low + 1);
      case 0xa:
      case 0xc: {
        const [n, s] = lenAt(pos, low);
        return Array.from({ length: n }, (_, k) => read(uint(s + k * refSize, refSize), depth + 1));
      }
      case 0xd: {
        const [n, s] = lenAt(pos, low);
        const out: { [k: string]: PV } = {};
        for (let k = 0; k < n; k++) {
          const key = read(uint(s + k * refSize, refSize), depth + 1);
          out[String(key)] = read(uint(s + (n + k) * refSize, refSize), depth + 1);
        }
        return out;
      }
      default:
        throw new Error("unsupported binary plist object");
    }
  };
  return read(top, 0);
}

function b64(s: string): Uint8Array {
  const bin = atob(s.replace(/\s+/g, ""));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** XML plist reader (tag-level, no DOM so it also runs in Node tests and workers). */
export function parseXmlPlist(xml: string): PV {
  const re = /<(\/?)([A-Za-z]+)(?:\s[^>]*?)?(\/?)>|([^<]+)/g;
  const toks: { close: boolean; tag: string; self: boolean; text: string }[] = [];
  const clean = xml.replace(/<\?xml[\s\S]*?\?>|<!DOCTYPE[\s\S]*?>|<!--[\s\S]*?-->/g, "");
  for (let m; (m = re.exec(clean)); ) toks.push({ close: m[1] === "/", tag: m[2] ?? "", self: m[3] === "/", text: m[4] ?? "" });
  let i = 0;
  const text = () => {
    let s = "";
    while (i < toks.length && !toks[i].tag) s += toks[i++].text;
    return decodeEntities(s);
  };
  const value = (depth: number): PV => {
    if (depth > 64) throw new Error("corrupt XML plist (too deep)");
    while (i < toks.length && !toks[i].tag) i++;
    const tk = toks[i++];
    if (!tk || tk.close) throw new Error("corrupt XML plist");
    const { tag } = tk;
    if (tk.self) return tag === "true" ? true : tag === "false" ? false : tag === "dict" ? {} : tag === "array" ? [] : tag === "string" ? "" : null;
    let out: PV;
    if (tag === "dict") {
      const d: { [k: string]: PV } = {};
      for (;;) {
        while (i < toks.length && !toks[i].tag) i++;
        if (!toks[i]) throw new Error("corrupt XML plist");
        if (toks[i].close) break;
        i++; // <key>
        const key = text();
        i++; // </key>
        d[key] = value(depth + 1);
      }
      out = d;
    } else if (tag === "array") {
      const a: PV[] = [];
      for (;;) {
        while (i < toks.length && !toks[i].tag) i++;
        if (!toks[i]) throw new Error("corrupt XML plist");
        if (toks[i].close) break;
        a.push(value(depth + 1));
      }
      out = a;
    } else {
      const s = text();
      out = tag === "data" ? b64(s) : tag === "integer" ? parseInt(s, 10) : tag === "real" ? parseFloat(s) : s;
    }
    i++; // closing tag
    return out;
  };
  while (i < toks.length && toks[i].tag !== "plist") i++;
  if (i >= toks.length) throw new Error("not an XML plist");
  i++;
  return value(0);
}

const NAMED: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'", nbsp: "\u00a0" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const cp = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(cp) && cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
    }
    return NAMED[e.toLowerCase()] ?? m;
  });
}

/** Safari's text/plain wrapper: take what is inside <pre>…</pre>. Plain text passes through. */
export function unwrapHtml(html: string): string {
  const m = /<pre\b[^>]*>([\s\S]*?)<\/pre\s*>/i.exec(html);
  if (m) return decodeEntities(m[1]);
  if (/<\s*(html|body|head)\b/i.test(html)) throw new Error("the web archive contains an HTML page without a <pre> text block");
  return html;
}

export type WebArchiveResult = { ok: true; text: string } | { ok: false; error: string };

/** Turn the bytes of a .webarchive into the plain puzzle input. */
export function extractWebArchive(bytes: Uint8Array): WebArchiveResult {
  let plist: PV;
  try {
    if (isBinaryPlist(bytes)) plist = parseBinaryPlist(bytes);
    else if (looksLikeXmlPlist(bytes)) plist = parseXmlPlist(new TextDecoder("utf-8").decode(bytes));
    else return { ok: false, error: "not a web archive (neither a binary nor an XML plist)" };
  } catch (e) {
    return { ok: false, error: `could not read the web archive: ${(e as Error).message}` };
  }
  const main = plist && typeof plist === "object" && !Array.isArray(plist) && !(plist instanceof Uint8Array) ? plist["WebMainResource"] : null;
  if (!main || typeof main !== "object" || Array.isArray(main) || main instanceof Uint8Array) return { ok: false, error: "the web archive has no main resource" };
  const data = main["WebResourceData"];
  if (!(data instanceof Uint8Array)) return { ok: false, error: "the web archive main resource has no data" };
  const enc = typeof main["WebResourceTextEncodingName"] === "string" ? (main["WebResourceTextEncodingName"] as string) : "utf-8";
  let raw: string;
  try {
    raw = new TextDecoder(enc).decode(data);
  } catch {
    raw = new TextDecoder("utf-8").decode(data);
  }
  try {
    // Unwrap regardless of the reported MIME type: Safari says text/plain but stores HTML.
    return { ok: true, text: unwrapHtml(raw) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export const isWebArchiveName = (name: string) => /\.webarchive$/i.test(name);
