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

test("mobile header above the cover draws no hairline", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?panelCover");
  await expect(page.getByRole("img", { name: "Demo cover" })).toBeVisible();
  await expect(page.locator("header").first()).toHaveCSS("border-bottom-width", "0px");
});

test.describe("compact sheet header", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  for (const accent of ["", "&accent"]) {
    test(`the title and circles start at its top, under a corner-high handle${accent && " with an accent"}`, async ({ page }) => {
      await page.goto(`/?panelCover${accent}`);
      const header = page.locator("[data-detail-panel] header");
      const top = (await header.boundingBox())!.y;
      expect((await header.getByRole("heading").boundingBox())!.y - top).toBeLessThan(2);

      const actions = header.locator("[data-action-circle-group] > button");
      await expect(actions).toHaveCount(2);
      for (const action of await actions.all()) {
        expect((await action.boundingBox())!.height).toBe(44);
        expect((await action.locator("> span").boundingBox())!.y - top).toBeLessThan(2);
      }

      const handle = await page.getByRole("button", { name: "Resize panel" }).evaluate((el) => {
        const panel = el.closest("aside")!;
        return {
          bottom: el.getBoundingClientRect().bottom - panel.getBoundingClientRect().top,
          radius: parseFloat(getComputedStyle(panel).borderTopLeftRadius),
        };
      });
      expect(handle.radius).toBeGreaterThan(0);
      expect(Math.abs(handle.bottom - handle.radius)).toBeLessThanOrEqual(0.5);
    });
  }

  for (const width of [667, 932]) {
    test(`a sheet-viewport host keeps the padded header and 24px handle at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 430 });
      await page.goto("/?panelCover&sheetViewport");
      const header = page.locator("[data-detail-panel] header");
      await expect(header).toHaveCSS("padding-top", "4px");
      await expect(header).toHaveCSS("padding-bottom", "4px");
      await expect(header).toHaveCSS("align-items", "center");
      await expect(header.getByRole("button", { name: "Close" })).toHaveCSS("align-items", "center");
      expect((await page.getByRole("button", { name: "Resize panel" }).boundingBox())!.height).toBe(24);
    });
  }
});
