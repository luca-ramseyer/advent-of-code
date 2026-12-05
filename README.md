# advent-of-code

My Advent of Code solutions (Python + TypeScript), solved and edited in-browser.

A small Next.js app on Vercel (Hobby, free tier):

- **Public pages** (no login): every year and day, code per language with syntax highlighting, notes, last-run timings and the git history of the day.
- **Owner-only editor**: sign in with GitHub, edit in Monaco, run Python (Pyodide) and TypeScript in Web Workers right in the browser, save by committing to GitHub.
- **Private inputs**: puzzle inputs never touch git. They live in a private Vercel Blob store (or in your browser's localStorage when no store is configured).

Puzzles and inputs belong to [adventofcode.com](https://adventofcode.com). This repo only links to puzzles and never contains puzzle text or inputs.

## Repo layout

```
solutions/<year>/day<NN>/solution.py   # def part1(input), def part2(input)
solutions/<year>/day<NN>/solution.ts   # export function part1(input) / export const part2 = ...
solutions/<year>/day<NN>/notes.md      # optional, rendered on the day page
solutions/<year>/day<NN>/timings.json  # written by Save: last run times on the real input
solutions/2026/day00/                  # template/demo day, not a real puzzle
src/                                   # the Next.js app
```

Convention: both languages define `part1(input)` and `part2(input)`. Both get the same input string (the stored input with one trailing newline removed). Return values are shown as the answers, `print` / `console.log` go to the log. Async functions (`async def`, `async (input) => …`) work.

## Architecture

| Piece | How |
|---|---|
| Framework | Next.js 16 App Router, TypeScript, plain CSS |
| Auth | Auth.js (next-auth v5) GitHub provider, JWT sessions (no database). `signIn` callback only lets `OWNER_GITHUB_USERNAME` in, and every owner API route checks the session again server-side (`ownerGuard()` in `src/auth.ts`). |
| Content (public pages) | GitHub REST API on `SAVE_BRANCH` (default `solutions`; falls back to `main` until that branch exists). Responses are cached with `revalidate: 60` and tag `solutions`; Save calls `revalidateTag` + `revalidatePath`, so new code is visible right away. If GitHub is unreachable or rate limited, pages fall back to the `solutions/` folder bundled with the deployment. Commit history is cached for 5 minutes and degrades to a short message on rate limits. |
| Save | `POST /api/save` (owner only) commits all changed files in one commit via the Git Data API using the server-side `GITHUB_TOKEN`. Creates `SAVE_BRANCH` from `main` if missing. Never writes to `main` unless you set `SAVE_BRANCH=main`. |
| Highlighting | shiki, server-side, light + dark themes |
| TypeScript runner | Module Web Worker (`src/lib/runner/ts.worker.ts`). Sucrase strips types and turns `export` into CommonJS, then the code is evaluated and `part1`/`part2` are called and timed. `import` is not supported (single-file solutions). |
| Python runner | Module Web Worker (`public/workers/py-worker.mjs`) that loads Pyodide from the jsDelivr CDN with a dynamic `import()`, only on the first Python run. Pinned version (`PYODIDE_VERSION`). CDN instead of npm keeps ~10 MB of wasm out of the Vercel deployment and needs no bundler config. `import numpy` etc. auto-loads Pyodide packages. |
| Timeout / Stop | Each run has a timeout (default 30 s, `NEXT_PUBLIC_RUN_TIMEOUT_MS`), counted from when user code starts (not while Pyodide downloads). Timeout or Stop terminates the worker; the next run creates a new one (for Python that means loading Pyodide again, a few seconds, cached by the browser). |
| Inputs | `GET/PUT /api/inputs` (owner only) read/write `inputs/<year>/day<NN>/input.txt` and `example.txt` in a **private** Vercel Blob store. Without `BLOB_READ_WRITE_TOKEN` the editor switches to a clearly labelled localStorage mode. |
| Analytics | `@vercel/analytics` `<Analytics />` in the root layout |

Why Vercel Blob for inputs: it is free on Hobby, supports private blobs, needs no extra account, and a single env var connects it. A private gist would need a classic token with `gist` scope (wider than the repo-scoped fine-grained PAT); a private repo would need a second PAT or a broader one.

## Puzzle inputs in the editor

The Input panel has a small **Example input** box and the **Real input**:

- Paste into the textarea, or click **Upload file** / drag `input.txt` (as downloaded from adventofcode.com) onto the panel. Any text file works, and so does a Safari **`.webarchive`**: it is detected by extension or by the `bplist00` magic (binary or XML plist), the text is taken from inside Safari's `<pre>` HTML wrapper (whatever MIME type it reports) and HTML entities are decoded. Line count and first lines are shown so you can check it; broken or non-text archives give a clear error.
- Your code receives the whole input as **one string**: `part1(input)`, then `input.strip().splitlines()`. The starter template for new days says so in a comment and the editor shows a hint.
- The file is read in the browser (`File.text()`); the panel shows the line count, size and first lines. **Replace** picks another file, **Clear** empties it.
- Limit 2 MB, enforced in the browser and again by the API. Binary or oversized files get a clear error and the current input stays.
- **Save inputs** stores both in the private Blob store (owner-only API) or, in local mode, in localStorage. Inputs never go to the repo or to public pages.
- The stored copy is kept exactly as uploaded; the runner gets it with one trailing newline stripped.

## Local development

```bash
npm install
cp .env.example .env.local     # fill in what you have; everything is optional for read-only browsing
npm run dev                     # http://localhost:3000
```

- Without `GITHUB_TOKEN`, public pages read from the GitHub API unauthenticated (60 requests/hour) and fall back to local files. Set `CONTENT_SOURCE=local` to always read `solutions/` from disk.
- Without `BLOB_READ_WRITE_TOKEN`, inputs are stored in localStorage.
- To sign in locally you need the OAuth app with the localhost callback (see below).
- `/dev/runner` is a runner test page without auth. It exists in `next dev` and in production builds only when `ENABLE_DEV_RUNNER=1` is set (used by Playwright). Never set that on Vercel.

### Scripts

| Command | What |
|---|---|
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests (TS runner, owner guard, request validation, input helpers) |
| `npm run test:e2e` | Playwright (Chromium): builds, starts on :3100 and runs real TS and Python (Pyodide from CDN, needs internet) through the workers, timeout + Stop, owner/non-owner API checks, editor flow, input file upload (3000-line file) + drag and drop + 2 MB limit. First time: `npx playwright install chromium`. |

## Environment variables

| Name | Required | Default | What |
|---|---|---|---|
| `GITHUB_ID` | for sign-in | – | OAuth app client ID (`AUTH_GITHUB_ID` also works) |
| `GITHUB_SECRET` | for sign-in | – | OAuth app client secret (`AUTH_GITHUB_SECRET` also works) |
| `AUTH_SECRET` | yes (prod) | – | Encrypts session cookies. `npx auth secret` or `openssl rand -base64 32` |
| `OWNER_GITHUB_USERNAME` | no | `luca-ramseyer` | The only GitHub login allowed to sign in and edit |
| `GITHUB_TOKEN` | for Save | – | Fine-grained PAT, this repo only, Contents read/write. Server-side only. Also raises the API rate limit for public pages. |
| `SAVE_BRANCH` | no | `solutions` | Branch that Save commits to and public pages read from |
| `BLOB_READ_WRITE_TOKEN` | no | – | Private Vercel Blob store for inputs. Set automatically when you connect a store to the project. |
| `GITHUB_REPO` | no | `luca-ramseyer/advent-of-code` | `owner/name` of this repo |
| `NEXT_PUBLIC_RUN_TIMEOUT_MS` | no | `30000` | Run timeout |
| `CONTENT_SOURCE` | no | `github` | `local` = read `solutions/` from disk only |
| `ENABLE_DEV_RUNNER` | no | – | `1` exposes `/dev/runner` in a production build (tests only) |

## Setup on Vercel (one-time, ~10 minutes)

### a) GitHub OAuth app

Make two apps, one for local and one for production (an OAuth app has one callback URL).

1. GitHub → avatar → **Settings** → **Developer settings** → **OAuth Apps** → **New OAuth App**.
2. Local app:
   - Application name: `AoC (local)`
   - Homepage URL: `http://localhost:3000`
   - Authorization callback URL: `http://localhost:3000/api/auth/callback/github`
3. **Register application** → copy the **Client ID** → **Generate a new client secret** → copy it. Put both in `.env.local` as `GITHUB_ID` / `GITHUB_SECRET`.
4. Production app: same steps with
   - Homepage URL: `https://<project>.vercel.app`
   - Authorization callback URL: `https://<project>.vercel.app/api/auth/callback/github`
   - With a custom domain, use that domain for both URLs instead (`https://aoc.example.com/api/auth/callback/github`).
5. Put the production Client ID/secret into Vercel (step c).

Preview deployments get random URLs that don't match the callback, so sign-in only works on the production URL. Public pages work everywhere. If you need sign-in on previews later, set `AUTH_URL` / use Auth.js's `redirectProxyUrl` pointing at the production URL.

### b) Fine-grained personal access token (for Save)

1. GitHub → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. Name `aoc-save`, expiration e.g. 90 days (note the date; Save fails with a clear error when it expires).
3. **Resource owner**: luca-ramseyer. **Repository access**: *Only select repositories* → `advent-of-code`.
4. **Repository permissions** → **Contents**: *Read and write* (Metadata: read-only is added automatically). Nothing else.
5. **Generate token**, copy it → Vercel env `GITHUB_TOKEN`.

### c) Import to Vercel and set env vars

1. [vercel.com/new](https://vercel.com/new) → **Import** `luca-ramseyer/advent-of-code` → Framework preset **Next.js** (auto) → keep defaults.
2. **Environment Variables** (Production; add to Preview too if you want), then **Deploy**:
   - `GITHUB_ID`, `GITHUB_SECRET` (production OAuth app)
   - `AUTH_SECRET` (step f)
   - `OWNER_GITHUB_USERNAME` = `luca-ramseyer`
   - `GITHUB_TOKEN` (step b)
   - `SAVE_BRANCH` = `solutions` (or `main`, see below)
3. After the first deploy, copy the production URL and check that it matches the OAuth app's URLs.
4. Production branch stays `main`. Saving to the `solutions` branch does **not** trigger a production deploy; pages pick up new code through the API (60 s cache, instant after Save). Vercel may build previews for `solutions` pushes; you can turn that off in **Settings → Git → Ignored Build Step** (`[ "$VERCEL_GIT_COMMIT_REF" = "solutions" ] && exit 0 || exit 1`).

### d) Private Blob store for inputs

1. Vercel project → **Storage** → **Create Database** → **Blob** → name `aoc-inputs` → access **Private** → **Create**.
2. **Connect** it to the project (all environments). This adds `BLOB_READ_WRITE_TOKEN` automatically.
3. **Redeploy** (Deployments → ⋯ → Redeploy) so the variable is picked up.
4. Hobby includes a free Blob allowance (a few hundred KB of inputs is far below it).

### e) Web Analytics

1. Vercel project → **Analytics** → **Enable** (Web Analytics).
2. Redeploy. The `<Analytics />` component is already in `src/app/layout.tsx`.
3. Hobby: free, limited monthly events and shorter data retention; no custom events needed here.

### f) AUTH_SECRET

```bash
npx auth secret           # prints a value (and writes .env.local locally)
# or
openssl rand -base64 32
```

Use one value for local `.env.local` and a different one for Vercel.

## Save branch: `solutions` (default) or `main`

- `solutions` (default): Save never touches `main`. No production rebuild per save, and the code is still public on GitHub. Merge `solutions` into `main` whenever you like.
- `main`: set `SAVE_BRANCH=main`. Every Save is a commit on `main` and triggers a production deploy. Fine on Hobby, though not needed for freshness: pages already update through the API.

## Known limitations

- TypeScript solutions are single files: no `import` of npm packages in the browser runner.
- Timings are measured in the browser (`performance.now()`, coarsened by browsers to ~0.1 ms) and depend on the machine.
- After a timeout/Stop in Python, the next run reloads Pyodide (a few seconds).
- Monaco and Pyodide load from the jsDelivr CDN.
