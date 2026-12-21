import { expect, test } from "@playwright/test";

test("desktop header without a cover draws a 1px hairline", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?panelCover&noCover");
  await expect(page.locator("header").first()).toHaveCSS("border-bottom-width", "1px");
});

test("desktop header floating over a cover draws no hairline", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?panelCover");
  await expect(page.getByRole("img", { name: "Demo cover" })).toBeVisible();
  await expect(page.locator("header").first()).toHaveCSS("border-bottom-width", "0px");
});

test("mobile header above the cover keeps its hairline", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?panelCover");
  await expect(page.getByRole("img", { name: "Demo cover" })).toBeVisible();
  await expect(page.locator("header").first()).toHaveCSS("border-bottom-width", "1px");
});
