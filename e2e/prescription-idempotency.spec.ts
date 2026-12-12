import { test, expect } from "@playwright/test";
import {
  apiFetch,
  fixture,
  login,
  openEditor,
  selectPersonalPatient,
  useWorkspace,
} from "./helpers";

async function addNapa(page: import("@playwright/test").Page) {
  await page
    .getByRole("button", { name: /Add the first medicine/ })
    .click();
  const search = page
    .locator('input[placeholder="Search or type a medicine"]')
    .first();
  await search.fill("Napa");
  await page.waitForTimeout(700);
  await search.press("ArrowDown");
  await search.press("Enter");
}

test.describe("prescription creation idempotency", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await useWorkspace(page, fixture().personalWorkspaceId);
  });

  test("reuses one key after a failed request and does not send it on edit", async ({
    page,
  }) => {
    const keys: string[] = [];
    const patchKeys: Array<string | undefined> = [];
    let createAttempts = 0;

    page.on("request", (request) => {
      if (
        request.method() === "PATCH" &&
        /\/api\/v1\/prescription\/[^/]+$/.test(request.url())
      ) {
        patchKeys.push(request.headers()["idempotency-key"]);
      }
    });

    await page.route("**/api/v1/prescription", async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      createAttempts += 1;
      keys.push(route.request().headers()["idempotency-key"] || "");
      if (createAttempts === 1) {
        await route.abort("failed");
      } else {
        await route.continue();
      }
    });

    await openEditor(page);
    await selectPersonalPatient(page);
    await page.getByLabel("Diagnosis").fill("Idempotency retry");
    await addNapa(page);

    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText(/Failed to fetch|Network Error/i).first()).toBeVisible();
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({
      timeout: 20_000,
    });

    expect(createAttempts).toBe(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);

    const list = await apiFetch<{
      body: { data: Array<{ id: string }> };
    }>(page, "http://127.0.0.1:5100/api/v1/prescription/my-prescriptions?page=1&limit=10");
    const id = list.body.data[0]!.id;
    expect(id).toBeTruthy();

    await page.getByLabel("Chief complaints").fill("Edited after create");
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({
      timeout: 20_000,
    });
    expect(patchKeys.length).toBeGreaterThan(0);
    expect(patchKeys.every((value) => value === undefined)).toBe(true);
  });

  test("prevents a double-submit from issuing two creation requests", async ({
    page,
  }) => {
    let createAttempts = 0;
    await page.route("**/api/v1/prescription", async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      createAttempts += 1;
      await new Promise((resolve) => setTimeout(resolve, 400));
      await route.continue();
    });

    await openEditor(page);
    await selectPersonalPatient(page);
    await page.getByLabel("Diagnosis").fill("Double submit");
    await addNapa(page);

    const save = page.getByRole("button", { name: "Save Draft" });
    await save.click();
    await save.click({ force: true });
    await expect(page.getByText("All changes saved")).toBeVisible({
      timeout: 20_000,
    });
    expect(createAttempts).toBe(1);
  });

  test("recovers the same key after a lost response and browser refresh", async ({ page }) => {
    const keys: string[] = [];
    let createAttempts = 0;

    await page.route("**/api/v1/prescription", async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      createAttempts += 1;
      keys.push(route.request().headers()["idempotency-key"] || "");
      if (createAttempts === 1) {
        await route.fetch();
        await route.abort("failed");
      } else {
        await route.continue();
      }
    });

    await openEditor(page);
    await selectPersonalPatient(page);
    await page.getByLabel("Diagnosis").fill("Refresh recovery");
    await addNapa(page);
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByRole("button", { name: "Save Draft" })).toBeEnabled({
      timeout: 10_000,
    });

    await page.reload();
    await openEditor(page);
    await selectPersonalPatient(page);
    await page.getByLabel("Diagnosis").fill("Refresh recovery");
    await addNapa(page);
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({
      timeout: 20_000,
    });

    expect(createAttempts).toBe(2);
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);

    const list = await apiFetch<{
      body: { data: Array<{ id: string; diagnosis?: string }> };
    }>(page, "http://127.0.0.1:5100/api/v1/prescription/my-prescriptions?page=1&limit=20");
    const matches = list.body.data.filter(
      (item) => item.diagnosis === "Refresh recovery",
    );
    expect(matches).toHaveLength(1);
  });
});
