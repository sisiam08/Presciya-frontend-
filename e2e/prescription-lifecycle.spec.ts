import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import {
  apiFetch,
  fixture,
  login,
  openEditor,
  selectPersonalPatient,
  useWorkspace,
} from "./helpers";

const backend = "http://127.0.0.1:5100/api/v1";
let prescriptionId = "";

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

test.describe.serial("prescription lifecycle", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await useWorkspace(page, fixture().personalWorkspaceId);
  });

  test("creates, paginates, saves and reopens a personal prescription", async ({
    page,
  }) => {
    await openEditor(page);
    const patientId = await selectPersonalPatient(page);
    const patientUpdate = await apiFetch<{ status: number }>(
      page,
      `${backend}/patient/${patientId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ height: 170, weight: 65 }),
      },
    );
    expect(patientUpdate.status).toBe(200);
    await page.reload();
    await page.getByRole("button", { name: "New Prescription" }).click();
    await selectPersonalPatient(page);
    await expect(page.getByText(/Height:\s*170 cm/)).toBeVisible();
    await expect(page.getByText(/Weight:\s*65 kg/)).toBeVisible();

    const longComplaints = (
      "Long clinical history with intermittent symptoms and review details. "
    ).repeat(80).trimEnd();
    await page.getByLabel("Chief complaints").fill(longComplaints);
    await page.getByLabel("History").fill("No known asthma");
    await page.getByLabel("Diagnosis").fill("Long-content regression");
    await page
      .getByLabel("Clinical instruction")
      .fill("Complete the full course");
    await page.getByLabel("BP").fill("120/80");
    await page.getByLabel("Pulse").fill("82");
    for (const label of [
      "R/R",
      "Heart",
      "Lungs",
      "Bowel",
      "Bladder",
      "SpO₂",
      "Systemic",
    ]) {
      await expect(page.getByLabel(label).first()).toBeVisible();
    }
    await expect(page.getByLabel("Anaemia")).toHaveCount(0);
    await expect(page.getByLabel("Cyanosis")).toHaveCount(0);

    await expect(page.getByText("Rx", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("No medicines added.")).toBeVisible();
    const rxPage = page.locator("[data-a4-page]").first();
    await expect(rxPage.getByText("Tablet", { exact: true })).toHaveCount(0);
    await expect(rxPage.getByText("7 days", { exact: true })).toHaveCount(0);
    await expect(rxPage.getByText(/after meal/i)).toHaveCount(0);

    await addNapa(page);

    await page.getByRole("button", { name: "Edit medicine 1 details" }).click();
    const medicineDialog = page.getByRole("dialog", { name: "Medicine details" });
    await expect(medicineDialog.getByText("Dosages pattern", { exact: false })).toHaveCount(0);
    const morning = medicineDialog.getByLabel("Morning", { exact: true });
    const evening = medicineDialog.getByLabel("Evening", { exact: true });
    const night = medicineDialog.getByLabel("Night", { exact: true });
    const midnight = medicineDialog.getByLabel("Mid-Night", { exact: true });
    await expect(morning).toHaveValue("1");
    await expect(evening).toHaveValue("1");
    await expect(night).toHaveValue("1");
    await expect(midnight).toHaveValue("0");
    await morning.fill("1");
    await evening.fill("2");
    await night.fill("0");
    await midnight.fill("1");
    await medicineDialog
      .getByLabel("Special Instructions")
      .fill("Take with water");
    await medicineDialog
      .getByRole("button", { name: "Apply changes" })
      .click();
    await expect(page.getByText("1+2+0+1")).toBeVisible();
    await expect(page.getByText("Take with water")).toBeVisible();
    await page.getByRole("button", { name: "Add medicine" }).click();
    const second = page.getByLabel("Medicine 2 brand");
    await second.fill("E2E Hand-written Medicine");
    await second.press("Tab");

    await expect(page.locator("[data-a4-page]").first()).toBeVisible();
    const pageCount = await page.locator("[data-a4-page]").count();
    expect(pageCount).toBeGreaterThan(1);
    const heights = await page
      .locator("[data-a4-page]")
      .evaluateAll((pages) =>
        pages.map((page) => Math.round(page.getBoundingClientRect().height)),
      );
    expect(heights.every((height) => height === 1123)).toBeTruthy();

    const clinicalOrder = [
      "Chief Complaints",
      "History",
      "On Examination",
      "Diagnosis",
      "Investigation",
      "Instruction",
      "Next Visit",
    ];
    for (const label of clinicalOrder) {
      await expect(
        page
          .locator("[data-a4-page]")
          .getByText(label, { exact: true })
          .first(),
      ).toBeVisible();
    }
    await expect(
      page.locator("[data-a4-page]").getByText("Advice", { exact: true }),
    ).toHaveCount(0);

    await page.getByRole("button", { name: "Move medicine 2 up" }).click();
    await expect(page.getByLabel("Medicine 1 brand")).toHaveValue(
      "E2E Hand-written Medicine",
    );

    await page.getByRole("button", { name: "Edit medicine 2 details" }).click();
    const reopened = page.getByRole("dialog", { name: "Medicine details" });
    await expect(reopened.getByLabel("Morning", { exact: true })).toHaveValue("1");
    await expect(reopened.getByLabel("Evening", { exact: true })).toHaveValue("2");
    await expect(reopened.getByLabel("Night", { exact: true })).toHaveValue("0");
    await expect(reopened.getByLabel("Mid-Night", { exact: true })).toHaveValue("1");
    await expect(reopened.getByLabel("Special Instructions")).toHaveValue("Take with water");
    await reopened.getByRole("button", { name: "Close medicine details" }).click();

    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({
      timeout: 20_000,
    });

    const list = await apiFetch<{
      status: number;
      body: { data: Array<{ id: string; status: string }> };
    }>(page, `${backend}/prescription/my-prescriptions?page=1&limit=10`);
    expect(list.status).toBe(200);
    prescriptionId = list.body.data[0]!.id;
    expect(prescriptionId).toBeTruthy();

    const draftPdf = await page.request.get(
      `/api/prescriptions/${prescriptionId}/pdf`,
    );
    expect(draftPdf.status()).toBe(404);
    const missingPdf = await page.request.get(
      "/api/prescriptions/00000000-0000-4000-8000-000000000000/pdf",
    );
    expect(missingPdf.status()).toBe(404);

    await page.getByRole("button", { name: "Back" }).click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Edit" }).first().click();
    const complaintLocator = page.locator(
      'textarea[aria-label^="Chief complaints"]',
    );
    await expect(complaintLocator.first()).toBeVisible();
    const complaintChunks = await complaintLocator.evaluateAll((nodes) =>
      nodes.map((node) => (node as HTMLTextAreaElement).value),
    );
    expect(complaintChunks.join("").trimEnd()).toBe(
      longComplaints.trimEnd(),
    );
    await expect(page.getByLabel("Medicine 1 brand")).toHaveValue(
      "E2E Hand-written Medicine",
    );

    await page.getByRole("button", { name: "Edit medicine 2 details" }).click();
    const reopenedAfterSave = page.getByRole("dialog", { name: "Medicine details" });
    await expect(reopenedAfterSave.getByLabel("Morning", { exact: true })).toHaveValue("1");
    await expect(reopenedAfterSave.getByLabel("Evening", { exact: true })).toHaveValue("2");
    await expect(reopenedAfterSave.getByLabel("Night", { exact: true })).toHaveValue("0");
    await expect(reopenedAfterSave.getByLabel("Mid-Night", { exact: true })).toHaveValue("1");
    await expect(reopenedAfterSave.getByLabel("Special Instructions")).toHaveValue("Take with water");
    await reopenedAfterSave.getByLabel("Morning", { exact: true }).fill("9");
    await reopenedAfterSave.getByRole("button", { name: "Cancel" }).click();
    await expect(reopenedAfterSave).toHaveCount(0);
    await page.getByRole("button", { name: "Edit medicine 2 details" }).click();
    const afterCancel = page.getByRole("dialog", { name: "Medicine details" });
    await expect(afterCancel.getByLabel("Morning", { exact: true })).toHaveValue("1");
    await afterCancel.getByRole("button", { name: "Cancel" }).click();
  });

  test("switches all five templates without losing the draft", async ({
    page,
  }) => {
    await page.goto("/dashboard/prescriptions");
    await page.getByRole("button", { name: "Edit" }).first().click();
    const templates = [
      "DEFAULT",
      "MODERN_CLINICAL",
      "MINIMAL_PROFESSIONAL",
      "MODERN_MEDICAL",
      "ELEGANT_COMPACT",
    ];
    for (const template of templates) {
      await page.getByLabel("Design").selectOption(template);
      await page.waitForTimeout(400);
      await expect(page.locator("[data-a4-page]").first()).toBeVisible();
      expect(await page.locator("[data-a4-page]").count()).toBeGreaterThan(0);
    }
    await page.getByLabel("Design").selectOption("MODERN_CLINICAL");
    await page.getByRole("button", { name: "Save Draft" }).click();
    await expect(page.getByText("All changes saved")).toBeVisible({
      timeout: 20_000,
    });
  });

  test("finalizes, becomes read-only and rejects direct mutation", async ({
    page,
  }) => {
    await page.goto("/dashboard/prescriptions");
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByRole("button", { name: "Finalize Prescription" }).click();
    await page
      .getByRole("button", { name: "Finalize prescription", exact: true })
      .click();
    await page.waitForTimeout(2500);

    await expect(page.getByRole("button", { name: "Save Draft" })).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Finalize Prescription" }),
    ).toBeDisabled();
    await expect(page.getByLabel("Chief complaints")).toHaveCount(0);

    const draftMutation = await apiFetch<{ status: number }>(
      page,
      `${backend}/prescription/${prescriptionId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ diagnosis: "Illegal mutation" }),
      },
    );
    expect(draftMutation.status).toBe(400);

    const detail = await apiFetch<{
      status: number;
      body: { data: { status: string; serialNumber: string } };
    }>(page, `${backend}/prescription/${prescriptionId}`);
    expect(detail.body.data.status).toBe("FINALIZED");
    expect(detail.body.data.serialNumber).toBeTruthy();

    const pdfResponse = await page.request.get(
      `/api/prescriptions/${prescriptionId}/pdf`,
    );
    expect(pdfResponse.status()).toBe(200);
    const pdfBytes = await pdfResponse.body();
    expect(pdfBytes.subarray(0, 5).toString()).toBe("%PDF-");
    const pdf = await PDFDocument.load(pdfBytes);
    expect(pdf.getPageCount()).toBeGreaterThan(3);
    const size = pdf.getPage(0).getSize();
    expect(Math.round(size.width)).toBeGreaterThanOrEqual(595);
    expect(Math.round(size.width)).toBeLessThanOrEqual(596);
  });

  test("creates and finalizes an amendment without changing the original", async ({
    page,
  }) => {
    const original = await apiFetch<{
      body: { data: { history: string; status: string; version: number } };
    }>(page, `${backend}/prescription/${prescriptionId}`);

    const amended = await apiFetch<{
      status: number;
      body: { data: { id: string; version: number; supersedesId: string } };
    }>(page, `${backend}/prescription/${prescriptionId}/amend`, {
      method: "POST",
    });
    expect(amended.status).toBe(201);
    expect(amended.body.data.version).toBe(2);
    expect(amended.body.data.supersedesId).toBe(prescriptionId);

    const amendmentId = amended.body.data.id;
    await apiFetch(page, `${backend}/prescription/${amendmentId}`, {
      method: "PATCH",
      body: JSON.stringify({ history: "Amended E2E history" }),
    });
    const finalized = await apiFetch<{ status: number }>(
      page,
      `${backend}/prescription/${amendmentId}/finalize`,
      { method: "POST" },
    );
    expect(finalized.status).toBe(200);

    const originalAfter = await apiFetch<{
      body: { data: { history: string; status: string; version: number } };
    }>(page, `${backend}/prescription/${prescriptionId}`);
    expect(originalAfter.body.data.history).toBe(original.body.data.history);
    expect(originalAfter.body.data.status).toBe("FINALIZED");
    expect(originalAfter.body.data.version).toBe(1);

    const amendment = await apiFetch<{
      body: { data: { history: string; status: string; version: number } };
    }>(page, `${backend}/prescription/${amendmentId}`);
    expect(amendment.body.data.history).toBe("Amended E2E history");
    expect(amendment.body.data.status).toBe("FINALIZED");
    expect(amendment.body.data.version).toBe(2);
  });

  test("removing the only medicine restores the Rx empty state", async ({ page }) => {
    await openEditor(page);
    await selectPersonalPatient(page);
    await expect(page.getByText("No medicines added.")).toBeVisible();
    await addNapa(page);
    await expect(page.getByLabel("Medicine 1 brand")).not.toHaveValue("");
    await page.getByRole("button", { name: "Remove medicine 1" }).click();
    await expect(page.getByText("No medicines added.")).toBeVisible();
    const rxPage = page.locator("[data-a4-page]").first();
    await expect(rxPage.getByText("Tablet", { exact: true })).toHaveCount(0);
    await expect(rxPage.getByText("7 days", { exact: true })).toHaveCount(0);
  });
});
