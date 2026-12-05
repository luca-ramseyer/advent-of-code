import { expect, test, type Page } from "@playwright/test";

const INPUT = "3 4\n4 3\n2 5\n";

async function run(page: Page, lang: "ts" | "py", code: string, input = INPUT) {
  await page.getByTestId(`lang-${lang}`).click();
  await page.getByTestId("code").fill(code);
  await page.getByTestId("input").fill(input);
  await page.getByTestId("run").click();
}

async function report(page: Page, label: string) {
  const text = async (id: string) => ((await page.getByTestId(id).count()) ? (await page.getByTestId(id).innerText()).trim() : "");
  const out = {
    status: await text("run-status"),
    part1: await text("value-part1"),
    part1Time: await text("ms-part1"),
    part2: await text("value-part2"),
    part2Time: await text("ms-part2"),
    logs: await text("run-logs"),
    error: await text("run-error"),
  };
  console.log(`[e2e] ${label}: ${JSON.stringify(out)}`);
  return out;
}

test("TypeScript runs in a worker (export function, export const, async)", async ({ page }) => {
  await page.goto("/dev/runner");
  await run(
    page,
    "ts",
    `export function part1(input: string): number {
  const lines = input.trim().split("\\n");
  console.log("ts lines", lines.length);
  return lines.length;
}
export const part2 = async (input: string) => {
  await new Promise((r) => setTimeout(r, 10));
  return input.trim().split(/\\s+/).map(Number).reduce((a, b) => a + b, 0);
};`,
  );
  await expect(page.getByTestId("run-status")).toHaveText("Done", { timeout: 30_000 });
  const out = await report(page, "TypeScript");
  expect(out.part1).toBe("3");
  expect(out.part2).toBe("21");
  expect(out.logs).toContain("ts lines 3");
  expect(out.part1Time).toMatch(/ms$|s$/);
});

test("Python runs in Pyodide (lazy-loaded, sync + async parts)", async ({ page }) => {
  const pyodideRequests: string[] = [];
  page.on("request", (r) => r.url().includes("pyodide") && pyodideRequests.push(r.url()));
  await page.goto("/dev/runner");
  expect(pyodideRequests).toHaveLength(0); // not loaded until Python is first used
  await run(
    page,
    "py",
    `import asyncio

def part1(input):
    lines = input.strip().splitlines()
    print("py lines", len(lines))
    return len(lines)

async def part2(input):
    await asyncio.sleep(0.01)
    return sum(int(x) for x in input.split())
`,
  );
  await expect(page.getByTestId("run-status")).toHaveText("Done", { timeout: 90_000 });
  const out = await report(page, "Python");
  expect(out.part1).toBe("3");
  expect(out.part2).toBe("21");
  expect(out.logs).toContain("py lines 3");
  expect(pyodideRequests.length).toBeGreaterThan(0);
});

test("infinite loop is terminated by the timeout, and the runner recovers", async ({ page }) => {
  await page.goto("/dev/runner?timeout=2000");
  await run(page, "ts", `export function part1() { while (true) {} }`);
  await expect(page.getByTestId("run-status")).toHaveText("Timed out", { timeout: 15_000 });
  await report(page, "TS timeout");
  await expect(page.getByTestId("run-error")).toContainText("terminated");

  // A fresh worker is created on the next run.
  await run(page, "ts", `export const part1 = () => 42`);
  await expect(page.getByTestId("run-status")).toHaveText("Done");
  await expect(page.getByTestId("value-part1")).toHaveText("42");
});

test("Stop button kills a running worker", async ({ page }) => {
  await page.goto("/dev/runner?timeout=60000");
  await run(page, "ts", `export function part1() { while (true) {} }`);
  await expect(page.getByTestId("stop")).toBeEnabled();
  await page.waitForTimeout(500);
  await page.getByTestId("stop").click();
  await expect(page.getByTestId("run-status")).toHaveText("Stopped");
  await report(page, "TS stop");
});

test("owner API routes reject anonymous requests", async ({ request }) => {
  const save = await request.post("/api/save", { data: { year: 2026, day: 1, code: { ts: "x" } } });
  expect(save.status()).toBe(401);
  const read = await request.get("/api/inputs?year=2026&day=1");
  expect(read.status()).toBe(401);
  const write = await request.put("/api/inputs", { data: { year: 2026, day: 1, kind: "input", text: "x" } });
  expect(write.status()).toBe(401);
});

test("public pages render the template day", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Advent of Code" })).toBeVisible();
  await page.goto("/2026/0");
  await expect(page.getByRole("tab", { name: "Python" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "TypeScript" })).toBeVisible();
  await expect(page.locator(".shiki").first()).toBeVisible();
  await expect(page.getByText("template / demo day", { exact: true })).toBeVisible();
});
