import { expect, test, type Locator } from "@playwright/test";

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
      await expect(actions).toHaveCount(3);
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

test.describe("active header buttons", () => {
  // White at 34% over the demo accent #6b7280 (12% at rest), and the neutral border token.
  const accentActive = "color(srgb 0.616941 0.635059 0.671294)";
  const neutralActive = "rgb(229, 231, 235)";

  for (const [query, expected] of [["&accent", accentActive], ["", neutralActive]]) {
    test(`grouped circles use the ${query ? "lighter accent" : "neutral color"}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/?panelCover${query}`);
      for (const name of ["Share", "Extend panel", "Close"]) {
        const button = page.locator("[data-detail-panel] header").getByRole("button", { name });
        await button.hover();
        await expect(button.locator("> span")).toHaveCSS("background-color", expected);
      }
    });
  }

  test("icon buttons use the lighter accent", async ({ page }) => {
    await page.setViewportSize({ width: 932, height: 430 });
    await page.goto("/?panelCover&sheetViewport&accent");
    for (const name of ["Extend panel", "Close"]) {
      const button = page.locator("[data-detail-panel] header").getByRole("button", { name });
      await button.hover();
      await expect(button).toHaveCSS("background-color", accentActive);
    }
  });
});

async function centerY(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return box.y + box.height / 2;
}

test.describe("extend control", () => {
  test("extends and shrinks a sheet from its grouped header at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?panelCover&edgeTab");
    const group = page.locator("[data-detail-panel] header [data-action-circle-group]");
    const disk = (name: string) => group.getByRole("button", { name }).locator("> span");
    expect(Math.abs((await centerY(disk("Extend panel"))) - (await centerY(disk("Close"))))).toBeLessThanOrEqual(0.5);

    await group.getByRole("button", { name: "Extend panel" }).click();
    await expect(page.getByText("Family column")).toBeVisible();
    await expect(page.getByRole("button", { name: "Shrink panel" })).toHaveCount(1);
    await group.getByRole("button", { name: "Shrink panel" }).click();
    await expect(page.getByText("Family column")).toHaveCount(0);
  });

  test("uses an icon button inside a sheet-viewport host at 932px", async ({ page }) => {
    await page.setViewportSize({ width: 932, height: 430 });
    await page.goto("/?panelCover&sheetViewport&edgeTab");
    const header = page.locator("[data-detail-panel] header");
    await expect(header.locator("[data-action-circle-group]")).toHaveCount(0);
    const extend = header.getByRole("button", { name: "Extend panel" });
    await expect(extend).toBeVisible();
    await expect(page.getByRole("button", { name: "Hide panel" })).toHaveCount(0);
    expect(Math.abs((await centerY(extend)) - (await centerY(header.getByRole("button", { name: "Close" }))))).toBeLessThanOrEqual(0.5);

    await extend.click();
    await expect(page.getByText("Family column")).toBeVisible();
    await header.getByRole("button", { name: "Shrink panel" }).click();
    await expect(page.getByText("Family column")).toHaveCount(0);
  });

  test("leaves the desktop header alone and shrinks from the edge tab", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/?panelCover&edgeTab");
    const header = page.locator("[data-detail-panel] header");
    await expect(header.getByRole("button", { name: "Extend panel" })).toHaveCount(0);

    await page.getByRole("button", { name: "Extend panel" }).click();
    await expect(header.getByRole("button", { name: "Shrink panel" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Hide panel" })).toHaveCount(0);
    await page.getByRole("button", { name: "Shrink panel" }).click();
    await expect(page.getByRole("button", { name: "Hide panel" })).toBeVisible();
  });

  test("a panel expanded on a phone can still be shrunk after a rotation", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/?panelCover&edgeTab");
    await page.getByRole("button", { name: "Extend panel" }).click();
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator("[data-detail-panel] header").getByRole("button", { name: "Shrink panel" })).toHaveCount(0);
    await page.getByRole("button", { name: "Shrink panel" }).click();
    await expect(page.getByText("Family column")).toHaveCount(0);
  });
});
