import { expect, test } from "@playwright/test";

test("analyzes code, shows results and restores history", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Access password").fill("a-strong-example-password-for-tests");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Use your own OpenAI API key in Settings.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("OpenAI API key").fill("test-user-key");
  await page.getByRole("button", { name: "Save key" }).click();
  await page.getByRole("button", { name: "Explain Code" }).click();
  await expect(page.getByText("Sorts values using QuickSort.")).toBeVisible();
  await expect(page.getByText("Defines the sorting function.")).toBeVisible();
  await page.getByRole("button", { name: "Complexity", exact: true }).click();
  await expect(page.getByText("O(n log n)")).toBeVisible();
  await page.getByRole("button", { name: "Refactor", exact: true }).last().click();
  await expect(page.getByText("Uses a numeric comparator.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Analysis history")).toContainText("History (1)");
  await page.getByLabel("Analysis history").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Explanation", exact: true }).click();
  await expect(page.getByText("Sorts values using QuickSort.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Access password")).toBeVisible();
});

test("shows an error for empty code", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Access password").fill("a-strong-example-password-for-tests");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.getByRole("button", { name: "Explain Code" }).click();
  await expect(page.getByText("Enter code before requesting an analysis.")).toBeVisible();
});
