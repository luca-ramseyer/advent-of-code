import { expect, test, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";
import { BINARY_WEBARCHIVE, FIXTURE_LINES } from "../unit/webarchive.fixture";

// Mints an Auth.js session cookie with the test AUTH_SECRET from playwright.config.ts,
// so the owner-only editor can be exercised without a real GitHub OAuth round trip.
const SECRET = "e2e-only-not-a-real-secret-0123456789abcdef";
const COOKIE = "authjs.session-token";

async function signInAs(context: BrowserContext, login: string) {
  const value = await encode({ token: { name: login, login, sub: "1" }, secret: SECRET, salt: COOKIE });
  await context.addCookies([{ name: COOKIE, value, domain: "localhost", path: "/", httpOnly: true, sameSite: "Lax" }]);
}

test("non-owner session is rejected by owner API routes and the editor", async ({ context, page }) => {
  await signInAs(context, "someone-else");
  const save = await page.request.post("/api/save", { data: { year: 2026, day: 1, code: { ts: "x" } } });
  expect(save.status()).toBe(403);
  const inputs = await page.request.get("/api/inputs?year=2026&day=1");
  expect(inputs.status()).toBe(403);
  await page.goto("/2026/0/edit");
  await expect(page.getByRole("heading", { name: "Owner only" })).toBeVisible();
});

test("owner editor: buffers survive language switch, run works, inputs fall back to localStorage", async ({ context, page }) => {
  await signInAs(context, "luca-ramseyer");
  await page.goto("/2026/0/edit");
  await expect(page.locator(".monaco-editor").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Local mode: no Blob storage configured")).toBeVisible();

  // Edit the Python buffer, switch to TypeScript and back: the edit must still be there.
  const editor = page.locator(".monaco-editor").first();
  await editor.click();
  // Monaco picks key bindings from the user agent (Windows UA in the Desktop Chrome device): Ctrl+End = end of document.
  await page.keyboard.press("Control+End");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Shift+Tab"); // leave the function body
  await page.keyboard.type("# owner-edit-marker", { delay: 40 });
  await page.keyboard.press("Escape"); // close any suggestion widget
  await page.getByRole("button", { name: /^TypeScript/ }).click();
  await expect(page.locator(".view-lines")).toContainText("hello from TypeScript");
  await page.getByRole("button", { name: /^Python/ }).click();
  await expect(page.locator(".view-lines")).toContainText("owner-edit-marker");
  await expect(page.getByRole("button", { name: "Python •" })).toBeVisible(); // dirty marker

  await page.getByLabel("Example").fill("ab\ncd\nef");
  await page.getByRole("button", { name: "Save inputs" }).click();
  await expect(page.getByText("Saved in this browser")).toBeVisible();

  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByTestId("run-status")).toHaveText(/Done|Error/, { timeout: 90_000 });
  await expect(page.getByTestId("run-status"), await page.getByTestId("run-output").innerText()).toHaveText("Done");
  await expect(page.getByTestId("value-part1")).toHaveText("3");
  await expect(page.getByTestId("value-part2")).toHaveText("6");
  console.log(`[e2e] editor python run: part1=${await page.getByTestId("value-part1").innerText()} (${await page.getByTestId("ms-part1").innerText()}), part2=${await page.getByTestId("value-part2").innerText()} (${await page.getByTestId("ms-part2").innerText()})`);

  // Save passes the owner guard and reaches GitHub; with no GITHUB_TOKEN in tests it reports a clear error.
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Save failed/)).toBeVisible();
});

test("owner editor: upload input.txt, preview it, run part1 on it, reject oversized files", async ({ context, page }) => {
  await signInAs(context, "luca-ramseyer");
  await page.goto("/2026/0/edit");
  await expect(page.locator(".monaco-editor").first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /^TypeScript/ }).click();

  // A big file like a real AoC download: 3000 lines with a trailing newline.
  const lines = Array.from({ length: 3000 }, (_, i) => `${i} ${i * 7} ${i % 13}`);
  const fileInput = page.getByTestId("input-file");
  await fileInput.setInputFiles({ name: "input.txt", mimeType: "text/plain", buffer: Buffer.from(lines.join("\n") + "\n") });
  await expect(page.getByTestId("input-stats")).toContainText("input.txt · 3000 lines");
  await expect(page.getByTestId("input-preview")).toContainText("0 0 0\n1 7 1");
  await expect(page.getByRole("button", { name: "Run on real input" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByTestId("run-status")).toHaveText("Done", { timeout: 30_000 });
  await expect(page.getByTestId("value-part1")).toHaveText("3000");
  console.log(`[e2e] uploaded input.txt (3000 lines), TS part1=${await page.getByTestId("value-part1").innerText()} (${await page.getByTestId("ms-part1").innerText()})`);

  // Oversized file: clear error, current input kept.
  await fileInput.setInputFiles({ name: "huge.txt", mimeType: "text/plain", buffer: Buffer.alloc(2 * 1024 * 1024 + 1, "x") });
  await expect(page.getByTestId("input-error")).toContainText("the limit is 2.00 MB");
  await expect(page.getByTestId("input-stats")).toContainText("3000 lines");

  // Drag and drop onto the panel goes through the same path.
  const dt = await page.evaluateHandle(() => {
    const d = new DataTransfer();
    d.items.add(new File(["a\nb\n"], "drop.txt", { type: "text/plain" }));
    return d;
  });
  await page.getByTestId("input-dropzone").dispatchEvent("drop", { dataTransfer: dt });
  await expect(page.getByTestId("input-stats")).toContainText("drop.txt · 2 lines");
  await page.screenshot({ path: "test-results/upload-panel.png" });

  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByTestId("input-stats")).toContainText("0 lines");
});

test("owner editor: upload a Safari .webarchive (binary plist), HTML wrapper stripped, hint visible", async ({ context, page }) => {
  await signInAs(context, "luca-ramseyer");
  await page.goto("/2026/0/edit");
  await expect(page.locator(".monaco-editor").first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: /^TypeScript/ }).click();
  await expect(page.getByTestId("input-hint")).toContainText("one string");
  await expect(page.getByRole("button", { name: "Upload file" })).toBeVisible();

  await page.getByTestId("input-file").setInputFiles({ name: "input.webarchive", mimeType: "", buffer: Buffer.from(BINARY_WEBARCHIVE) });
  await expect(page.getByTestId("input-stats")).toContainText(`input.webarchive · Safari web archive unwrapped to plain text · ${FIXTURE_LINES} lines`);
  await expect(page.getByTestId("input-preview")).toContainText("588\n961");
  await expect(page.getByTestId("input-preview")).not.toContainText("<html");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.getByTestId("run-status")).toHaveText("Done", { timeout: 30_000 });
  await expect(page.getByTestId("value-part1")).toHaveText(String(FIXTURE_LINES));

  await page.getByTestId("input-file").setInputFiles({ name: "broken.webarchive", mimeType: "", buffer: Buffer.from("not a plist") });
  await expect(page.getByTestId("input-error")).toContainText("broken.webarchive: not a web archive");
  await expect(page.getByTestId("input-stats")).toContainText(`${FIXTURE_LINES} lines`);
});

test("owner editor: Save commits only the edited language; untouched editors are a no-op", async ({ context, page }) => {
  await signInAs(context, "luca-ramseyer");
  const bodies: { code: Record<string, string> }[] = [];
  await page.route("**/api/save", async (route) => {
    bodies.push(route.request().postDataJSON());
    await route.fulfill({ json: { ok: true, branch: "solutions", commit: { sha: "abcdef1234" } } });
  });
  await page.goto("/2026/1/edit");
  await expect(page.locator(".monaco-editor").first()).toBeVisible({ timeout: 30_000 });

  // Nothing edited: Save is a no-op with a clear message and sends no request.
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Nothing to save/)).toBeVisible();
  expect(bodies).toHaveLength(0);

  // Edit TypeScript only (Python stays the starter, even though it is the first tab).
  await page.getByRole("button", { name: /^TypeScript/ }).click();
  await page.locator(".monaco-editor").first().click();
  await page.keyboard.press("Control+End");
  await page.keyboard.type("\n// 12345", { delay: 40 });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/^Saved TypeScript to solutions/)).toBeVisible();
  expect(bodies).toHaveLength(1);
  expect(Object.keys(bodies[0].code)).toEqual(["ts"]);
  expect(bodies[0].code.ts.length).toBeGreaterThan(300); // starter plus the edit

  // Saved now: a second Save has nothing to commit.
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Nothing to save/)).toBeVisible();
  expect(bodies).toHaveLength(1);
});
