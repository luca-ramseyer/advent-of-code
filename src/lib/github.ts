import "server-only";
import { config } from "./config";

const API = "https://api.github.com";
export const CONTENT_TAG = "solutions";
export const REVALIDATE_SECONDS = 60;

type Cache = { fresh?: boolean; revalidate?: number };

export class GitHubError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function headers(extra: Record<string, string> = {}): HeadersInit {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "aoc-platform",
    ...extra,
  };
  if (config.githubToken) h.Authorization = `Bearer ${config.githubToken}`;
  return h;
}

async function gh(path: string, init: RequestInit & Cache = {}): Promise<Response> {
  const { fresh, revalidate, ...rest } = init;
  const cacheOpts: RequestInit =
    fresh || (rest.method && rest.method !== "GET")
      ? { cache: "no-store" }
      : { next: { revalidate: revalidate ?? REVALIDATE_SECONDS, tags: [CONTENT_TAG] } };
  return fetch(`${API}${path}`, { ...cacheOpts, ...rest, headers: headers(rest.headers as Record<string, string>) });
}

async function ghJson<T>(path: string, init: RequestInit & Cache = {}): Promise<T> {
  const res = await gh(path, init);
  if (!res.ok) throw new GitHubError(res.status, `GitHub ${init.method ?? "GET"} ${path}: ${res.status} ${await res.text().catch(() => "")}`.slice(0, 500));
  return res.json() as Promise<T>;
}

const repoPath = () => `/repos/${config.repo}`;

/** All file paths of a branch, or null when the branch does not exist. */
export async function listTree(branch: string, cache: Cache = {}): Promise<string[] | null> {
  const res = await gh(`${repoPath()}/git/trees/${encodeURIComponent(branch)}?recursive=1`, cache);
  if (res.status === 404 || res.status === 409) return null;
  if (!res.ok) throw new GitHubError(res.status, `GitHub tree ${branch}: ${res.status}`);
  const data = (await res.json()) as { tree: { path: string; type: string }[] };
  return data.tree.filter((t) => t.type === "blob").map((t) => t.path);
}

/** Raw file content, or null when missing. */
export async function readFile(path: string, branch: string, cache: Cache = {}): Promise<string | null> {
  const res = await gh(`${repoPath()}/contents/${path}?ref=${encodeURIComponent(branch)}`, {
    ...cache,
    headers: { Accept: "application/vnd.github.raw+json" },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new GitHubError(res.status, `GitHub read ${path}: ${res.status}`);
  return res.text();
}

export type Commit = { sha: string; message: string; date: string; url: string; author: string };

export async function listCommits(path: string, branch: string): Promise<Commit[]> {
  type Raw = { sha: string; html_url: string; commit: { message: string; author: { name: string; date: string } }; author?: { login: string } };
  const raw = await ghJson<Raw[]>(`${repoPath()}/commits?sha=${encodeURIComponent(branch)}&path=${encodeURIComponent(path)}&per_page=20`, {
    revalidate: 300,
  });
  return raw.map((c) => ({
    sha: c.sha,
    message: c.commit.message.split("\n")[0],
    date: c.commit.author.date,
    url: c.html_url,
    author: c.author?.login ?? c.commit.author.name,
  }));
}

/** Make sure `branch` exists, creating it from the base branch when missing. Returns its head sha. */
async function ensureBranch(branch: string): Promise<string> {
  const res = await gh(`${repoPath()}/git/ref/heads/${encodeURIComponent(branch)}`, { fresh: true });
  if (res.ok) return ((await res.json()) as { object: { sha: string } }).object.sha;
  if (res.status !== 404) throw new GitHubError(res.status, `GitHub ref ${branch}: ${res.status}`);
  const base = await ghJson<{ object: { sha: string } }>(`${repoPath()}/git/ref/heads/${config.baseBranch}`, { fresh: true });
  await ghJson(`${repoPath()}/git/refs`, {
    method: "POST",
    body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: base.object.sha }),
  });
  return base.object.sha;
}

/** Commit several files to `branch` in a single commit (Git Data API). */
export async function commitFiles(branch: string, files: { path: string; content: string }[], message: string) {
  if (!config.githubToken) throw new GitHubError(500, "GITHUB_TOKEN is not configured");
  const head = await ensureBranch(branch);
  const headCommit = await ghJson<{ tree: { sha: string } }>(`${repoPath()}/git/commits/${head}`, { fresh: true });
  const tree = await ghJson<{ sha: string }>(`${repoPath()}/git/trees`, {
    method: "POST",
    body: JSON.stringify({
      base_tree: headCommit.tree.sha,
      tree: files.map((f) => ({ path: f.path, mode: "100644", type: "blob", content: f.content })),
    }),
  });
  const commit = await ghJson<{ sha: string; html_url: string }>(`${repoPath()}/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message, tree: tree.sha, parents: [head] }),
  });
  await ghJson(`${repoPath()}/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });
  return { sha: commit.sha, url: commit.html_url };
}
