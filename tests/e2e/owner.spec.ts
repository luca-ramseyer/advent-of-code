import { expect, test, type BrowserContext } from "@playwright/test";
import { encode } from "next-auth/jwt";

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
  await page.keyboard.type("# owner-edit-marker");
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
