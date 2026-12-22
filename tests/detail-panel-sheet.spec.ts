import { expect, test, type Locator, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

// Synthetic touch through CDP: the browser applies touch-action and pointer capture as it would for a finger.
// `paced` waits a frame after each move, so the page renders the drag instead of receiving it at once.
async function touchDrag(page: Page, from: { x: number; y: number }, dy: number, paced = false) {
  const { x, y } = from;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let step = 1; step <= 10; step++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * step) / 10 }] });
    if (paced) await page.evaluate(() => new Promise(requestAnimationFrame));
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

  await touchDrag(page, centerOf((await page.getByRole("button", { name: "Share" }).boundingBox())!), -120);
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

type SheetSample = { resizing: boolean; layoutHeight: number; top: number };
type SheetRecorder = { samples: SheetSample[]; landings: number[]; transitions: string[]; stop: boolean };
type RecorderWindow = Window & { sheet: SheetRecorder };

async function recordSheet(page: Page) {
  await page.evaluate(() => {
    const shell = document.querySelector<HTMLElement>("[data-detail-panel]")!;
    const record: SheetRecorder = { samples: [], landings: [], transitions: [], stop: false };
    (window as unknown as RecorderWindow).sheet = record;
    const sample = () => {
      record.samples.push({ resizing: shell.hasAttribute("data-sheet-resizing"), layoutHeight: shell.offsetHeight, top: shell.getBoundingClientRect().top });
      if (!record.stop) requestAnimationFrame(sample);
    };
    // Captured on the document, so it reads where the settle ended before the panel returns to its CSS rest.
    document.addEventListener("transitionend", (event) => {
      if (event.target === shell && event.propertyName === "transform") record.landings.push(shell.getBoundingClientRect().top);
    }, true);
    document.addEventListener("transitionrun", (event) => {
      if (event.target === shell) record.transitions.push(event.propertyName);
    }, true);
    requestAnimationFrame(sample);
  });
}

async function expectSheetAtRest(page: Page) {
  const panel = page.locator("[data-detail-panel]");
  await expect(panel).not.toHaveAttribute("data-sheet-resizing");
  expect(await panel.evaluate((el: HTMLElement) => [el.style.height, el.style.transform, el.style.transition, el.style.willChange])).toEqual(["", "", "", ""]);
}

test("a dragged sheet keeps one layout height until it lands, without a jump", async ({ page }) => {
  await page.goto("/?panelCover");
  const panel = page.locator("[data-detail-panel]");
  const canvasHeight = await panel.evaluate((el: HTMLElement) => (el.offsetParent as HTMLElement).clientHeight);
  const fromGrabber = async () => centerOf((await page.getByRole("button", { name: "Resize panel" }).boundingBox())!);
  // At full the floating search field covers the grabber, so the drag starts on the header's bottom padding.
  const fromHeader = async () => {
    const box = (await page.locator("header").first().boundingBox())!;
    return { x: box.x + 8, y: box.y + box.height - 4 };
  };

  for (const { from, dy, position } of [
    { from: fromGrabber, dy: -450, position: "full" },
    { from: fromHeader, dy: 450, position: "peek" },
    { from: fromGrabber, dy: 250, position: "title" },
    { from: fromGrabber, dy: -250, position: "peek" },
  ]) {
    const start = await from();
    await recordSheet(page);
    await touchDrag(page, start, dy, true);
    await expect(panel).toHaveAttribute("data-sheet-position", position);
    await expectSheetAtRest(page);
    const { samples, landings } = await page.evaluate(() => {
      const record = (window as unknown as RecorderWindow).sheet;
      record.stop = true;
      return { samples: record.samples, landings: record.landings };
    });
    const moving = samples.filter((sample) => sample.resizing);
    expect(moving.length).toBeGreaterThanOrEqual(5);
    expect([...new Set(moving.map((sample) => sample.layoutHeight))]).toEqual([canvasHeight]);
    expect(landings).toHaveLength(1);
    const restTop = (await panel.boundingBox())!.y;
    expect(Math.abs(landings[0] - restTop)).toBeLessThanOrEqual(1);
  }
});

test("a released sheet reaches its rest without a transition under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/?panelCover");
  const grabber = centerOf((await page.getByRole("button", { name: "Resize panel" }).boundingBox())!);
  await recordSheet(page);
  await touchDrag(page, grabber, -450, true);
  await expect(page.locator("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "full");
  await expectSheetAtRest(page);
  expect(await page.evaluate(() => (window as unknown as RecorderWindow).sheet.transitions)).toEqual([]);
});
