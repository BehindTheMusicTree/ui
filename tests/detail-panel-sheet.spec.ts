import { expect, test, type Locator, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

// Synthetic touch through CDP: the browser applies touch-action and pointer capture as it would for a finger.
async function touchDrag(page: Page, from: { x: number; y: number }, dy: number) {
  const { x, y } = from;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let step = 1; step <= 10; step++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * step) / 10 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

function centerOf(box: { x: number; y: number; width: number; height: number }) {
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("a vertical drag on the body moves the sheet at peek and scrolls it only at full", async ({ page }) => {
  await page.goto("/?panelCover");
  const panel = page.locator("[data-detail-panel]");
  const scroller = page.locator("[data-panel-cover-scroll]");
  await expect(panel).toHaveAttribute("data-sheet-position", "peek");

  const body = (await page.locator("[data-panel-content]").boundingBox())!;
  await touchDrag(page, centerOf(body), -300);
  await expect(panel).toHaveAttribute("data-sheet-position", "full");
  expect(await scroller.evaluate((el) => el.scrollTop)).toBe(0);

  const fullBody = (await page.locator("[data-panel-content]").boundingBox())!;
  await touchDrag(page, centerOf(fullBody), -200);
  await expect(panel).toHaveAttribute("data-sheet-position", "full");
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
});

test("touch dragging the header raises and lowers the sheet", async ({ page }) => {
  await page.goto("/?panelCover");
  const grabber = page.getByRole("button", { name: "Resize panel" });
  await expect(grabber).toHaveAttribute("aria-expanded", "false");

  // Peek settles at the nearest rest, so raise past the midpoint: the finger travels to the top of the viewport.
  const title = (await page.getByRole("heading", { name: "Cover demo" }).boundingBox())!;
  await touchDrag(page, centerOf(title), 10 - centerOf(title).y);
  await expect(page.locator("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "full");
  await expect(grabber).toHaveAttribute("aria-expanded", "true");

  // Raised, the floating search field covers the top of the header, so drag from its bottom padding.
  const header = (await page.locator("header").first().boundingBox())!;
  await touchDrag(page, { x: header.x + 8, y: header.y + header.height - 4 }, 500);
  await expect(page.locator("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "peek");
  await expect(grabber).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("heading", { name: "Cover demo" })).toBeVisible();
});

test("a short upward drag moves the sheet before the finger lifts", async ({ page }) => {
  await page.goto("/?panelCover");
  const panel = page.locator("[data-detail-panel]");
  const grabber = (await page.getByRole("button", { name: "Resize panel" }).boundingBox())!;
  const from = centerOf(grabber);
  const topBefore = (await panel.boundingBox())!.y;

  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x, y: from.y - 16 }] });
  await expect.poll(async () => (await panel.boundingBox())!.y).toBeLessThan(topBefore - 8);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
});

test("a tap on the grabber with a few pixels of drift still toggles the sheet", async ({ page }) => {
  await page.goto("/?panelCover");
  const grabber = page.getByRole("button", { name: "Resize panel" });
  await expect(grabber).toHaveAttribute("aria-expanded", "false");

  const from = centerOf((await grabber.boundingBox())!);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from.x, y: from.y + 8 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(grabber).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "full");
});

test("a downward drag from peek settles at title-only and keeps the panel open", async ({ page }) => {
  await page.goto("/?panelCover");
  const grabber = page.getByRole("button", { name: "Resize panel" });
  await expect(grabber).toHaveAttribute("aria-expanded", "false");

  await touchDrag(page, centerOf((await grabber.boundingBox())!), 200);
  await expect(page.locator("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "title");
  await expect(page.getByRole("heading", { name: "Cover demo" })).toBeVisible();
  await expect(page.getByText("Panel closed")).toHaveCount(0);
});

test("a sheet-viewport host lays out the sheet above md and drags its header", async ({ page }) => {
  await page.setViewportSize({ width: 932, height: 430 });
  await page.goto("/?panelCover&sheetViewport");
  const grabber = page.getByRole("button", { name: "Resize panel" });
  await expect(grabber).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cover demo" })).toBeVisible();
  await expect(page.locator("[data-detail-panel] header").first()).toHaveCSS("position", "static");
  await expect(page.locator("[data-detail-panel] aside").first()).not.toHaveCSS("border-top-left-radius", "0px");

  const title = (await page.getByRole("heading", { name: "Cover demo" }).boundingBox())!;
  await touchDrag(page, centerOf(title), 10 - centerOf(title).y);
  await expect(grabber).toHaveAttribute("aria-expanded", "true");
});

test("a touch drag starting on a header control does not resize the sheet", async ({ page }) => {
  await page.goto("/?panelCover");
  const grabber = page.getByRole("button", { name: "Resize panel" });

  await touchDrag(page, centerOf((await page.getByRole("button", { name: "Toggle width" }).boundingBox())!), -120);
  await expect(grabber).toHaveAttribute("aria-expanded", "false");
});

test("header controls still respond to taps", async ({ page }) => {
  await page.goto("/?panelCover");
  await page.getByRole("button", { name: "Close" }).tap();
  await expect(page.getByText("Panel closed")).toBeVisible();
});

test("the grabber keeps a 24px target below its visible height", async ({ page }) => {
  await page.goto("/?panelCover");
  const grabber = page.getByRole("button", { name: "Resize panel" });
  const box = (await grabber.boundingBox())!;
  expect(box.height).toBeLessThan(20);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + 20);
  await expect(grabber).toHaveAttribute("aria-expanded", "true");
});
