import "server-only";
import { readdir, readFile as fsRead } from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { FILE_RE, LANG_FILE, LANGS, dayDir, type Lang, type Timings } from "./days";
import { listCommits, listTree, readFile, type Commit } from "./github";

// Content source: GitHub API on SAVE_BRANCH (falls back to main while that branch
// does not exist yet), cached for 60 s and revalidated on demand after Save.
// If GitHub is unreachable or rate limited, we fall back to the files bundled
// with the deployment (the deployed commit's `solutions/` folder).

export type DayInfo = { year: number; day: number; langs: Lang[]; hasNotes: boolean };
export type Source = { kind: "github"; branch: string } | { kind: "local" };
export type DayContent = { code: Partial<Record<Lang, string>>; notes?: string; timings?: Timings };

type Cache = { fresh?: boolean };

// Statically scoped to solutions/ so the bundler only traces that folder.
const readLocal = (repoPath: string) => fsRead(path.join(process.cwd(), "solutions", repoPath.replace(/^solutions\//, "")), "utf8");

async function localFiles(): Promise<string[]> {
  try {
    const entries = await readdir(path.join(process.cwd(), "solutions"), { recursive: true });
    return entries.map((e) => `solutions/${e.split(path.sep).join("/")}`);
  } catch {
    return [];
  }
}

async function resolveSource(cache: Cache = {}): Promise<{ source: Source; files: string[] }> {
  if (config.contentSource === "local") return { source: { kind: "local" }, files: await localFiles() };
  try {
    for (const branch of [...new Set([config.saveBranch, config.baseBranch])]) {
      const files = await listTree(branch, cache);
      if (files) return { source: { kind: "github", branch }, files };
    }
  } catch (e) {
    console.warn("[content] GitHub unavailable, using bundled files:", (e as Error).message);
  }
  return { source: { kind: "local" }, files: await localFiles() };
}

function groupDays(files: string[]): DayInfo[] {
  const map = new Map<string, DayInfo>();
  for (const f of files) {
    const m = FILE_RE.exec(f);
    if (!m) continue;
    const [, y, d, name] = m;
    const key = `${y}/${d}`;
    const info = map.get(key) ?? { year: Number(y), day: Number(d), langs: [], hasNotes: false };
    if (name === "solution.py") info.langs.push("py");
    if (name === "solution.ts") info.langs.push("ts");
    if (name === "notes.md") info.hasNotes = true;
    map.set(key, info);
  }
  return [...map.values()]
    .filter((d) => d.langs.length || d.hasNotes)
    .map((d) => ({ ...d, langs: LANGS.filter((l) => d.langs.includes(l)) }))
    .sort((a, b) => b.year - a.year || a.day - b.day);
}

export async function getListing(cache: Cache = {}) {
  const { source, files } = await resolveSource(cache);
  return { source, days: groupDays(files) };
}

export async function getDay(year: number, day: number, cache: Cache = {}): Promise<{ source: Source; content: DayContent | null }> {
  const { source, files } = await resolveSource(cache);
  const dir = dayDir(year, day);
  const has = (name: string) => files.includes(`${dir}/${name}`);
  const read = async (name: string): Promise<string | undefined> => {
    if (!has(name)) return undefined;
    if (source.kind === "local") return readLocal(`${dir}/${name}`);
    try {
      return (await readFile(`${dir}/${name}`, source.branch, cache)) ?? undefined;
    } catch {
      // Listing worked but a file read failed (e.g. rate limit mid-render): use bundled copy if any.
      return readLocal(`${dir}/${name}`).catch(() => undefined);
    }
  };

  const [py, ts, notes, timingsRaw] = await Promise.all([read(LANG_FILE.py), read(LANG_FILE.ts), read("notes.md"), read("timings.json")]);
  if (py === undefined && ts === undefined && notes === undefined) return { source, content: null };
  let timings: Timings | undefined;
  try {
    timings = timingsRaw ? (JSON.parse(timingsRaw) as Timings) : undefined;
  } catch {
    timings = undefined;
  }
  const code: DayContent["code"] = {};
  if (py !== undefined) code.py = py;
  if (ts !== undefined) code.ts = ts;
  return { source, content: { code, notes, timings } };
}

export type History = { ok: true; commits: Commit[] } | { ok: false; reason: string };

export async function getHistory(year: number, day: number, source: Source): Promise<History> {
  if (source.kind === "local") return { ok: false, reason: "History is unavailable right now (GitHub API not reachable)." };
  try {
    return { ok: true, commits: await listCommits(dayDir(year, day), source.branch) };
  } catch (e) {
    const status = (e as { status?: number }).status;
    return { ok: false, reason: status === 403 || status === 429 ? "GitHub API rate limit reached, try again later." : "Could not load history." };
  }
}
