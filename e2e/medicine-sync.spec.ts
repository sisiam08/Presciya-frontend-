import { test, expect } from "@playwright/test";
import {
  fixture,
  login,
  openEditor,
  selectPersonalPatient,
  useWorkspace,
  apiFetch,
} from "./helpers";

const backend = "http://127.0.0.1:5100/api/v1";

async function addCatalogMedicine(page: import("@playwright/test").Page) {
  const search = page
    .locator('input[placeholder="Search or type a medicine"]')
    .last();
  await search.fill("Napa");
  await page.waitForTimeout(800);
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(search).toHaveValue("Napa");
}

async function addHandwrittenMedicine(
  page: import("@playwright/test").Page,
  name: string,
  index: number,
) {
  await page.getByRole("button", { name: "Add medicine" }).click();
  const brand = page.getByLabel(`Medicine ${index} brand`);
  await brand.fill(name);
  await brand.press("Tab");
  await expect(brand).toHaveValue(name);
}

async function openDetails(page: import("@playwright/test").Page, index: number) {
  await page
    .getByRole("button", { name: `Edit medicine ${index} details` })
    .click();
  return page.getByRole("dialog", { name: "Medicine details" });
}

test.describe.serial("real-time medicine dialog synchronization", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await useWorkspace(page, fixture().personalWorkspaceId);
  });

  test("dialog edits update the Rx editor live, apply, reopen and cancel", async ({
    page,
  }) => {
    await openEditor(page);
    await selectPersonalPatient(page);
    await page.getByRole("button", { name: /Add the first medicine/ }).click();
    await addCatalogMedicine(page);

    const rx = page.locator("[data-a4-page]").first();
    await expect(rx.getByText("1+1+1")).toBeVisible();

    let dialog = await openDetails(page, 1);
    await dialog.getByLabel("Morning", { exact: true }).fill("2");
    // Real-time: the Rx editor must reflect the change before Apply.
    await expect(rx.getByText("2+1+1")).toBeVisible();

    await dialog.getByLabel("Evening", { exact: true }).fill("3");
    await dialog.getByLabel("Night", { exact: true }).fill("4");
    await dialog.getByLabel("Duration", { exact: true }).fill("10");
    await dialog.getByLabel("Special Instructions").fill("Live note");
    await expect(rx.getByText("2+3+4")).toBeVisible();
    await expect(rx.getByText("10 days", { exact: true })).toBeVisible();
    await expect(rx.getByText("Live note")).toBeVisible();

    await dialog.getByRole("button", { name: "Apply changes" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rx.getByText("2+3+4")).toBeVisible();

    dialog = await openDetails(page, 1);
    await expect(dialog.getByLabel("Morning", { exact: true })).toHaveValue("2");
    await expect(dialog.getByLabel("Evening", { exact: true })).toHaveValue("3");
    await expect(dialog.getByLabel("Night", { exact: true })).toHaveValue("4");
    await expect(dialog.getByLabel("Duration", { exact: true })).toHaveValue(
      "10",
    );
    await expect(dialog.getByLabel("Special Instructions")).toHaveValue(
      "Live note",
    );

    // Cancel must revert the live edit back to the last committed value.
    await dialog.getByLabel("Morning", { exact: true }).fill("9");
    await expect(rx.getByText("9+3+4")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(rx.getByText("2+3+4")).toBeVisible();
  });

  test("multiple medicines edit independently, keep order and remove immediately", async ({
    page,
  }) => {
    await openEditor(page);
    await selectPersonalPatient(page);
    await page.getByRole("button", { name: /Add the first medicine/ }).click();
    await addCatalogMedicine(page);
    await addHandwrittenMedicine(page, "Second Medicine", 2);
    await addHandwrittenMedicine(page, "Third Medicine", 3);

    const rx = page.locator("[data-a4-page]").first();
    await expect(page.getByLabel("Medicine 1 brand")).toHaveValue("Napa");
    await expect(page.getByLabel("Medicine 2 brand")).toHaveValue(
      "Second Medicine",
    );
    await expect(page.getByLabel("Medicine 3 brand")).toHaveValue(
      "Third Medicine",
    );

    let dialog = await openDetails(page, 1);
    await dialog.getByLabel("Morning", { exact: true }).fill("5");
    await dialog.getByRole("button", { name: "Apply changes" }).click();
    await expect(rx.getByText("5+1+1")).toBeVisible();

    dialog = await openDetails(page, 3);
    await dialog.getByLabel("Night", { exact: true }).fill("6");
    await dialog.getByRole("button", { name: "Apply changes" }).click();

    // Editing the first and last medicine must not change the other one.
    await expect(rx.getByText("5+1+1")).toBeVisible();
    await expect(rx.getByText("1+1+6")).toBeVisible();

    await page.getByRole("button", { name: "Remove medicine 2" }).click();
    await expect(page.getByText("Second Medicine")).toHaveCount(0);
    await expect(page.getByLabel("Medicine 1 brand")).toHaveValue("Napa");
    await expect(page.getByLabel("Medicine 2 brand")).toHaveValue(
      "Third Medicine",
    );
    await expect(rx.getByText("5+1+1")).toBeVisible();
    await expect(rx.getByText("1+1+6")).toBeVisible();
  });

  test("autosave persists latest medicine edits without stale overwrite", async ({
    page,
  }) => {
    await openEditor(page);
    await selectPersonalPatient(page);
    await page.getByRole("button", { name: /Add the first medicine/ }).click();
    await addCatalogMedicine(page);

    let dialog = await openDetails(page, 1);
    await dialog.getByLabel("Morning", { exact: true }).fill("2");
    await dialog.getByLabel("Evening", { exact: true }).fill("3");
    await dialog.getByRole("button", { name: "Apply changes" }).click();
    await expect(page.getByText("2+3+1")).toBeVisible();

    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({
      timeout: 20_000,
    });

    // A newer edit made while an autosave cycle is possible must win.
    dialog = await openDetails(page, 1);
    await dialog.getByLabel("Morning", { exact: true }).fill("4");
    await dialog.getByRole("button", { name: "Apply changes" }).click();
    await expect(page.getByText("4+3+1")).toBeVisible();

    await page.waitForTimeout(2500);
    await expect(page.getByText("All changes saved")).toBeVisible({
      timeout: 20_000,
    });

    const list = await apiFetch<{
      status: number;
      body: { data: Array<{ id: string }> };
    }>(page, `${backend}/prescription/my-prescriptions?page=1&limit=10`);
    expect(list.status).toBe(200);
    const id = list.body.data[0]?.id;
    expect(id).toBeTruthy();

    await page.getByRole("button", { name: "Back" }).click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Edit" }).first().click();

    const rx = page.locator("[data-a4-page]").first();
    await expect(rx.getByText("4+3+1")).toBeVisible();

    dialog = await openDetails(page, 1);
    await expect(dialog.getByLabel("Morning", { exact: true })).toHaveValue("4");
    await expect(dialog.getByLabel("Evening", { exact: true })).toHaveValue("3");
    await dialog.getByRole("button", { name: "Cancel" }).click();
  });
});
