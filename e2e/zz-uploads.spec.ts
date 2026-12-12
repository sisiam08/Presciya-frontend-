import { test, expect } from "@playwright/test";
import { fixture, login, useWorkspace } from "./helpers";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

test("uploads and renders a doctor signature from serveable storage", async ({
  page,
}) => {
  await login(page);
  await useWorkspace(page, fixture().personalWorkspaceId);
  await page.goto("/dashboard/profile");
  await page.getByRole("button", { name: "Edit Professional Info" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "signature.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(page.getByText("Signature Uploaded")).toBeVisible({
    timeout: 30_000,
  });
  const signature = page.getByAltText("Signature");
  await expect(signature).toBeVisible();
  await expect(signature).toHaveAttribute("src", /\/uploads\//);
  await expect
    .poll(() =>
      signature.evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
});
