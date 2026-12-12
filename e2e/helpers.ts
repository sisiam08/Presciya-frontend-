import fs from "fs";
import path from "path";
import { Page, expect } from "@playwright/test";

export type Fixture = {
  email: string;
  password: string;
  personalWorkspaceId: string;
  chamberWorkspaceId: string;
  chamberId: string;
  personalPatientId: string;
  chamberPatientId: string;
  paidAppointmentId: string;
  unpaidAppointmentId: string;
};

let cached: Fixture | null = null;

export function fixture(): Fixture {
  if (!cached) {
    cached = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, ".fixture.json"), "utf8"),
    ) as Fixture;
  }
  return cached;
}

export async function login(page: Page) {
  const data = fixture();
  await page.goto("/login");
  await page.getByLabel("Professional Email").fill(data.email);
  await page.getByLabel("Security Password").fill(data.password);
  await page.locator("form").getByRole("button", { name: "Login" }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 60_000 });
}

export async function useWorkspace(
  page: Page,
  workspaceId: string,
  chamberId?: string,
) {
  const result = await page.evaluate(
    async ({ workspaceId, chamberId }) => {
      const response = await fetch(
        "http://127.0.0.1:5100/api/v1/auth/switch-workspace",
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ workspaceId }),
        },
      );
      const body = await response.json();
      const token = body?.data?.accessToken;
      if (token) {
        document.cookie = `accessToken=${token}; path=/; SameSite=Lax`;
      }
      localStorage.setItem("activeWorkspaceId", workspaceId);
      if (chamberId) localStorage.setItem("activeChamberId", chamberId);
      else localStorage.removeItem("activeChamberId");
      localStorage.setItem("workspaceScope", "current");
      return { status: response.status, hasToken: Boolean(token) };
    },
    { workspaceId, chamberId },
  );
  if (result.status !== 200) {
    throw new Error(`Workspace switch failed: ${result.status}`);
  }
}

export async function apiFetch<T>(
  page: Page,
  url: string,
  options: RequestInit = {},
): Promise<T> {
  return page.evaluate(
    async ({ url, options }) => {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-workspace-id": localStorage.getItem("activeWorkspaceId") || "",
      };
      const chamberId = localStorage.getItem("activeChamberId");
      if (chamberId) headers["x-chamber-id"] = chamberId;
      const response = await fetch(url, {
        credentials: "include",
        ...options,
        headers: { ...headers, ...(options.headers as Record<string, string>) },
      });
      const text = await response.text();
      let body: unknown = text;
      try {
        body = JSON.parse(text);
      } catch {
        // keep text
      }
      return { status: response.status, body } as T;
    },
    { url, options },
  );
}

export async function openEditor(page: Page) {
  await page.goto("/dashboard/prescriptions");
  await page.getByRole("button", { name: "New Prescription" }).click();
  await expect(page.getByRole("heading", { name: "New Prescription" })).toBeVisible();
}

export async function selectPersonalPatient(page: Page) {
  const data = fixture();
  const field = page.getByPlaceholder("Search patient by name or phone…");
  await field.fill("E2E Patient");
  await page.waitForTimeout(700);
  await page
    .getByRole("button", { name: /E2E Patient/ })
    .filter({ hasText: "01711111111" })
    .first()
    .click();
  await expect(page.getByText(/Selected: E2E Patient/)).toBeVisible();
  return data.personalPatientId;
}
