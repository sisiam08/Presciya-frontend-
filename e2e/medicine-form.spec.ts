import { test, expect } from "@playwright/test";
import {
  fixture,
  login,
  openEditor,
  selectPersonalPatient,
  useWorkspace,
} from "./helpers";

async function addNapa(page: import("@playwright/test").Page) {
  const search = page
    .locator('input[placeholder="Search or type a medicine"]')
    .first();
  await search.fill("Napa");
  await page.waitForTimeout(700);
  await search.press("ArrowDown");
  await search.press("Enter");
}

test.describe.serial("medicine form visual behavior", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await useWorkspace(page, fixture().personalWorkspaceId);
  });

  test("empty Rx has no sample content and the form exposes clean defaults", async ({
    page,
  }) => {
    await openEditor(page);
    await selectPersonalPatient(page);

    const rxPage = page.locator("[data-a4-page]").first();
    await expect(page.getByText("No medicines added.")).toBeVisible();
    await expect(rxPage.getByText("Tablet", { exact: true })).toHaveCount(0);
    await expect(rxPage.getByText("7 days", { exact: true })).toHaveCount(0);
    await expect(rxPage.getByText(/after meal/i)).toHaveCount(0);

    const temperature = page.getByLabel("Temp");
    await expect(temperature).toHaveAttribute("placeholder", "\u00B0F");
    await expect(temperature).not.toHaveAttribute("placeholder", /\uFFFD/);

    await page.getByRole("button", { name: /Add the first medicine/ }).click();
    await page.getByRole("button", { name: "Edit medicine 1 details" }).click();
    const dialog = page.getByRole("dialog", { name: "Medicine details" });

    await expect(dialog.getByLabel("Morning", { exact: true })).toHaveValue(
      "1",
    );
    await expect(dialog.getByLabel("Evening", { exact: true })).toHaveValue(
      "1",
    );
    await expect(dialog.getByLabel("Night", { exact: true })).toHaveValue("1");
    await expect(dialog.getByLabel("Mid-Night", { exact: true })).toHaveValue(
      "0",
    );
    await expect(dialog.getByLabel("Duration", { exact: true })).toHaveValue(
      "7",
    );
    await expect(dialog.getByLabel("Duration unit")).toHaveValue("day");

    const controls = [
      dialog.getByLabel("Schedule type"),
      dialog.getByLabel("Meal timing"),
      dialog.getByLabel("Duration unit"),
      dialog.getByLabel("Morning", { exact: true }),
    ];
    for (const control of controls) {
      const styles = await control.evaluate((element) => {
        const computed = window.getComputedStyle(element);
        return {
          color: computed.color,
          backgroundColor: computed.backgroundColor,
          colorScheme: computed.colorScheme,
        };
      });
      expect(styles.color).not.toMatch(/rgba?\(0, 0, 0, 0\)|transparent/i);
      expect(styles.color).not.toEqual(styles.backgroundColor);
      expect(styles.colorScheme).toBe("light");
    }

    await dialog.getByLabel("Morning", { exact: true }).fill("9");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole("button", { name: "Edit medicine 1 details" }).click();
    const reopened = page.getByRole("dialog", { name: "Medicine details" });
    await expect(reopened.getByLabel("Morning", { exact: true })).toHaveValue(
      "1",
    );
    await reopened.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Add investigation" }).click();
    const removeInvestigation = page.getByRole("button", {
      name: "Remove investigation 1",
    });
    await expect(removeInvestigation.locator("svg")).toBeVisible();
    await expect(removeInvestigation).toHaveText("");

    await addNapa(page);
    await expect(page.getByLabel("Medicine 1 brand")).toHaveValue("Napa");
    await expect(rxPage.getByText("1+1+1")).toBeVisible();
    await expect(rxPage.getByText("7 days")).toBeVisible();
  });
});
