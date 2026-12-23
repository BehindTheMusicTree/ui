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

test.describe("active header buttons", () => {
  // White at 34% over the demo accent #6b7280 (12% at rest), and the neutral border token.
  const accentActive = "color(srgb 0.616941 0.635059 0.671294)";
  const neutralActive = "rgb(229, 231, 235)";

  for (const [query, expected] of [["&accent", accentActive], ["", neutralActive]]) {
    test(`grouped circles use the ${query ? "lighter accent" : "neutral color"}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/?panelCover${query}`);
      for (const name of ["Share", "Close"]) {
        const button = page.locator("[data-detail-panel] header").getByRole("button", { name });
        await button.hover();
        await expect(button.locator("> span")).toHaveCSS("background-color", expected);
      }
    });
  }

  // The header over a cover is untinted on desktop, so its button keeps the muted surface there.
  for (const [name, query, expected] of [
    ["the lighter accent in a tinted header", "&noCover", accentActive],
    ["the neutral color over a cover", "", "rgb(243, 244, 246)"],
  ]) {
    test(`icon buttons use ${name}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`/?panelCover&accent${query}`);
      const button = page.locator("[data-detail-panel] header").getByRole("button", { name: "Extend panel" });
      await button.hover();
      await expect(button).toHaveCSS("background-color", expected);
    });
  }
});

test.describe("sheet actions", () => {
  for (const [name, width, height, query] of [
    ["at 390px", 390, 844, ""],
    ["inside a sheet-viewport host at 932px", 932, 430, "&sheetViewport"],
  ] as const) {
    test(`are compact ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`/?panelCover&panelActionBand${query}`);
      const panel = page.locator("[data-detail-panel]");
      for (const label of ["Share", "Close"]) {
        const button = panel.locator("header").getByRole("button", { name: label });
        expect(await button.boundingBox()).toMatchObject({ width: 44, height: 44 });
        expect(await button.locator("> span").boundingBox()).toMatchObject({ width: 32, height: 32 });
      }
      const play = panel.getByRole("button", { name: "Play" });
      expect((await play.locator("> span").boundingBox())!.height).toBe(24);
    });
  }

  test("keep the full-size band disk on desktop", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/?panelCover&panelActionBand");
    const play = page.locator("[data-detail-panel]").getByRole("button", { name: "Play" });
    expect((await play.locator("> span").boundingBox())!.height).toBe(40);
  });
});

async function centerY(locator: Locator) {
  const box = (await locator.boundingBox())!;
  return box.y + box.height / 2;
}

test.describe("extend control", () => {
  for (const [name, width, height, query] of [
    ["at 390px", 390, 844, ""],
    ["inside a sheet-viewport host at 932px", 932, 430, "&sheetViewport"],
  ] as const) {
    test(`offers no expand control on a sheet ${name}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`/?panelCover&edgeTab${query}`);
      await expect(page.getByRole("button", { name: "Resize panel" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Extend panel" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Shrink panel" })).toHaveCount(0);
    });
  }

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

  test("a panel expanded on desktop becomes a sheet on a phone and stays compact after", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/?panelCover&edgeTab");
    await page.getByRole("button", { name: "Extend panel" }).click();
    await expect(page.getByText("Family column")).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "peek");
    await expect(page.getByText("Family column")).toHaveCount(0);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByRole("button", { name: "Extend panel" })).toBeVisible();
    await expect(page.getByText("Family column")).toHaveCount(0);
  });
});
