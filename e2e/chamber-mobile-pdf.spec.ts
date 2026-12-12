import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import {
  apiFetch,
  fixture,
  login,
  openEditor,
  useWorkspace,
} from "./helpers";

const backend = "http://127.0.0.1:5100/api/v1";

async function selectPaidVisit(page: import("@playwright/test").Page) {
  await page
    .getByRole("button", { name: /#1 E2E Chamber Patient/ })
    .click();
}

async function addNapa(page: import("@playwright/test").Page) {
  await page
    .getByRole("button", { name: /Add (the first )?medicine/ })
    .first()
    .click();
  const search = page
    .locator('input[placeholder="Search or type a medicine"]')
    .first();
  await search.fill("Napa");
  await page.waitForTimeout(700);
  await search.press("ArrowDown");
  await search.press("Enter");
}

test.describe.serial("chamber, mobile, Bangla and PDF", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await useWorkspace(
      page,
      fixture().chamberWorkspaceId,
      fixture().chamberId,
    );
  });

  test("enforces unpaid appointment restriction", async ({ page }) => {
    await openEditor(page);
    const data = fixture();
    const patientCheck = await apiFetch<{ status: number; body: unknown }>(
      page,
      `${backend}/patient/${data.chamberPatientId}`,
      {
        headers: {
          "x-workspace-id": data.chamberWorkspaceId,
          "x-chamber-id": data.chamberId,
        },
      },
    );
    expect(
      patientCheck.status,
      JSON.stringify({
        body: patientCheck.body,
        workspace: data.chamberWorkspaceId,
        chamber: data.chamberId,
        patient: data.chamberPatientId,
      }),
    ).toBe(200);
    const result = await apiFetch<{ status: number; body: { code?: string } }>(
      page,
      `${backend}/prescription`,
      {
        method: "POST",
        body: JSON.stringify({
          patientId: data.chamberPatientId,
          chamberId: data.chamberId,
          appointmentId: data.unpaidAppointmentId,
          diagnosis: "Unpaid appointment",
          medicines: [
            {
              brandName: "Napa",
              generic: "Paracetamol",
              type: "Tablet",
              usageType: "DAILY",
              dosagePattern: "1+0+1",
              duration: "5 days",
            },
          ],
        }),
      },
    );
    expect(result.status, JSON.stringify(result.body)).toBe(400);
    expect(result.body.code).toBe("PAYMENT_REQUIRED");
  });

  test("edits through mobile bottom sheets and finalizes a Bangla PDF", async ({
    page,
  }) => {
    await openEditor(page);
    await selectPaidVisit(page);
    await expect(page.getByText(/Height:?\s*168 cm/).first()).toBeVisible();
    await expect(page.getByText(/Weight:?\s*72 kg/).first()).toBeVisible();
    await page.getByLabel("Chief complaints").fill("Headache");
    await page.getByLabel("Diagnosis").fill("Tension headache");
    await addNapa(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Edit Diagnosis" }).click();
    const sheet = page.getByRole("dialog", { name: "Diagnosis" });
    await sheet.getByRole("textbox", { name: "Diagnosis" }).fill("Cancelled diagnosis");
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(
      page.getByRole("button", { name: "Edit Diagnosis" }),
    ).toContainText("Tension headache");

    await page.getByRole("button", { name: "Edit Diagnosis" }).click();
    await page
      .getByRole("dialog", { name: "Diagnosis" })
      .getByRole("textbox", { name: "Diagnosis" })
      .fill("Mobile applied diagnosis");
    await page.getByRole("button", { name: "Apply changes" }).click();
    await expect(
      page.getByRole("button", { name: "Edit Diagnosis" }),
    ).toContainText("Mobile applied diagnosis");

    await page.setViewportSize({ width: 360, height: 800 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(2);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByLabel("Language").selectOption("BANGLA");
    await page.getByLabel("Design").selectOption("MODERN_MEDICAL");
    await page.waitForTimeout(1000);
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({
      timeout: 20_000,
    });

    const list = await apiFetch<{
      body: { data: Array<{ id: string; status: string }> };
    }>(page, `${backend}/prescription/my-prescriptions?page=1&limit=10`);
    const prescription = list.body.data.find(
      (item) => item.status === "DRAFT",
    );
    expect(prescription).toBeTruthy();
    const id = prescription!.id;

    await page.getByRole("button", { name: "Finalize Prescription" }).click();
    await page
      .getByRole("button", { name: "Finalize prescription", exact: true })
      .click();
    await page.waitForTimeout(2500);

    const response = await page.request.get(`/api/prescriptions/${id}/pdf`);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/pdf");
    expect(response.headers()["content-disposition"]).toContain("attachment");
    expect(response.headers()["content-disposition"]).not.toContain("..");
    const bytes = await response.body();
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.subarray(-6).toString()).toContain("%%EOF");
    const pdfDocument = await PDFDocument.load(bytes);
    expect(pdfDocument.getPageCount()).toBe(1);
    const size = pdfDocument.getPage(0).getSize();
    expect(Math.round(size.width)).toBeGreaterThanOrEqual(595);
    expect(Math.round(size.width)).toBeLessThanOrEqual(596);
    expect(Math.round(size.height)).toBeGreaterThanOrEqual(841);
    expect(Math.round(size.height)).toBeLessThanOrEqual(842);
  });
});
