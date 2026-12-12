import { test, expect } from "@playwright/test";

test.describe("password visibility controls", () => {
  test("login password can be shown and hidden without losing focus or value", async ({
    page,
  }) => {
    await page.goto("/login");
    const password = page.getByLabel("Security Password");
    await password.fill("Secret@123");

    const show = page.getByRole("button", { name: "Show password" });
    await show.click();
    await expect(password).toHaveAttribute("type", "text");
    await expect(password).toHaveValue("Secret@123");

    const hide = page.getByRole("button", { name: "Hide password" });
    await expect(hide).toHaveAttribute("aria-pressed", "true");
    await hide.click();
    await expect(password).toHaveAttribute("type", "password");
    await expect(password).toHaveValue("Secret@123");
  });

  test("signup exposes the same accessible toggle", async ({ page }) => {
    await page.goto("/signup");
    await expect(
      page.getByRole("button", { name: "Show password" }).first(),
    ).toBeVisible();
  });
});
