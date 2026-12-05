// Python runner: a module Web Worker that lazy-loads Pyodide from the jsDelivr CDN.
// (Dynamic import, not importScripts: current Chromium refuses cross-origin importScripts.)
// Served as a static file so the bundler never touches Pyodide (keeps the Vercel build small).
const PYODIDE_VERSION = "314.0.8";
const INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;

const HELPER = `
import inspect, time
async def __aoc_call(fn, inp):
    t0 = time.perf_counter()
    r = fn(inp)
    if inspect.isawaitable(r):
        r = await r
    return [str(r), (time.perf_counter() - t0) * 1000]
`;

let pyodidePromise = null;
const post = (m) => self.postMessage(m);

// Drop Pyodide's internal frames so the traceback starts at the user's code.
function errText(err) {
  const msg = String(err && err.message ? err.message : err);
  const i = msg.indexOf('  File "<exec>"');
  return i > 0 ? "Traceback (most recent call last):\n" + msg.slice(i) : msg;
}

function getPyodide() {
  if (!pyodidePromise) {
    post({ type: "status", text: `Loading Python (Pyodide ${PYODIDE_VERSION}) from CDN…` });
    pyodidePromise = import(INDEX_URL + "pyodide.mjs").then((m) => m.loadPyodide({ indexURL: INDEX_URL }));
    pyodidePromise.catch(() => (pyodidePromise = null)); // allow a retry after a failed download
  }
  return pyodidePromise;
}

self.onmessage = async (e) => {
  const { code, input } = e.data;
  try {
    const py = await getPyodide();
    const toLog = { batched: (text) => post({ type: "log", text }) };
    py.setStdout(toLog);
    py.setStderr(toLog);
    await py.loadPackagesFromImports(code);
    const ns = py.globals.get("dict")();
    await py.runPythonAsync(HELPER, { globals: ns });
    post({ type: "started" });
    await py.runPythonAsync(code, { globals: ns });
    const call = ns.get("__aoc_call");
    for (const part of ["part1", "part2"]) {
      const fn = ns.get(part);
      if (!fn || typeof fn !== "function") {
        post({ type: "result", part, result: { missing: true } });
        continue;
      }
      try {
        const res = await call(fn, input);
        const [value, ms] = res.toJs();
        res.destroy();
        post({ type: "result", part, result: { value, ms } });
      } catch (err) {
        post({ type: "result", part, result: { error: errText(err) } });
      } finally {
        fn.destroy();
      }
    }
    call.destroy();
    ns.destroy();
  } catch (err) {
    post({ type: "error", message: errText(err) });
  }
  post({ type: "done" });
};
