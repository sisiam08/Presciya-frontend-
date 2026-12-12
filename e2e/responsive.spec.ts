import { test, expect } from "@playwright/test";
import { fixture, login, openEditor, useWorkspace } from "./helpers";

test("responsive editor viewports and clean browser console", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  const failures: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("requestfailed", (request) => {
    const failure = request.failure()?.errorText || "";
    if (!failure.includes("ERR_ABORTED")) {
      failures.push(`${request.method()} ${request.url()} ${failure}`);
    }
  });

  await login(page);
  await useWorkspace(page, fixture().personalWorkspaceId);

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1280, height: 800 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
    { width: 360, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    await openEditor(page);
    await expect(page.locator("[data-a4-page]").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `${viewport.width}px document overflow`).toBeLessThanOrEqual(2);
    await page.screenshot({
      path: testInfo.outputPath(`editor-${viewport.width}.png`),
      fullPage: false,
    });
    await page.getByRole("button", { name: "Back" }).click();
    await page.waitForTimeout(300);
  }

  expect(errors).toEqual([]);
  expect(failures).toEqual([]);
});
