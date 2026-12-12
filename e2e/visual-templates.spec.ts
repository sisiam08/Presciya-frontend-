import { test, expect } from "@playwright/test";
import {
  fixture,
  login,
  openEditor,
  selectPersonalPatient,
  useWorkspace,
} from "./helpers";

async function getPreview(
  page: import("@playwright/test").Page,
  template: string,
  language: string,
) {
  const workspaceId = await page.evaluate(() =>
    localStorage.getItem("activeWorkspaceId"),
  );
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await page.request.get(
        `http://127.0.0.1:5100/api/v1/prescription/template-preview?template=${template}&language=${language}`,
        { headers: { "x-workspace-id": workspaceId || "" } },
      );
      if (response.status() === 200) return response.text();
      lastError = new Error(`Preview returned ${response.status()}`);
    } catch (error) {
      lastError = error;
    }
    await page.waitForTimeout(500);
  }
  throw lastError;
}
const templates = [
  "DEFAULT",
  "MODERN_CLINICAL",
  "MINIMAL_PROFESSIONAL",
  "MODERN_MEDICAL",
  "ELEGANT_COMPACT",
] as const;

test.describe.serial("canonical visual regression", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await useWorkspace(page, fixture().personalWorkspaceId);
    await page.route("**api.qrserver.com/**", (route) => route.abort());
    await page.route("**fonts.googleapis.com/**", (route) => route.abort());
    await page.route("**fonts.gstatic.com/**", (route) => route.abort());
  });

  for (const template of templates) {
    test(`canonical ${template}`, async ({ page }) => {
      const html = await getPreview(page, template, "ENGLISH");
      await page.setContent(html, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(900);
      let previousHeight = 0;
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const height = await page.evaluate(
          () => document.documentElement.scrollHeight,
        );
        if (height === previousHeight) break;
        previousHeight = height;
        await page.waitForTimeout(250);
      }
      await expect(page).toHaveScreenshot(`canonical-${template}.png`, {
        fullPage: true,
      });
    });
  }

  test("canonical Bangla MODERN_MEDICAL", async ({ page }) => {
    const html = await getPreview(page, "MODERN_MEDICAL", "BANGLA");
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900);
    let previousHeight = 0;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const height = await page.evaluate(
        () => document.documentElement.scrollHeight,
      );
      if (height === previousHeight) break;
      previousHeight = height;
      await page.waitForTimeout(250);
    }
    await expect(page).toHaveScreenshot("canonical-bangla-modern-medical.png", {
      fullPage: true,
    });
  });

  test("editor template surfaces", async ({ page }) => {
    await page.clock.install({ time: new Date("2026-12-10T10:00:00Z") });
    await openEditor(page);
    await selectPersonalPatient(page);
    await page
      .getByRole("button", { name: /Add the first medicine/ })
      .click();
    const search = page
      .locator('input[placeholder="Search or type a medicine"]')
      .first();
    await search.fill("Napa");
    await page.waitForTimeout(700);
    await page
      .locator('[role="option"]:has-text("500 mg"):has-text("Tablet")')
      .first()
      .click();
    for (const template of templates) {
      await page.getByLabel("Design").selectOption(template);
      await page.waitForTimeout(500);
      await expect(
        page.locator("[data-a4-page]").first(),
      ).toHaveScreenshot(`editor-${template}.png`);
    }
  });
});
