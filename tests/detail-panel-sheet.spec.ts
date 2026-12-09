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

test("touch dragging the header raises and lowers the sheet", async ({ page }) => {
  await page.goto("/?panelCover");
  const grabber = page.getByRole("button", { name: "Resize panel" });
  await expect(grabber).toHaveAttribute("aria-expanded", "false");

  await touchDrag(page, centerOf((await page.getByRole("heading", { name: "Cover demo" }).boundingBox())!), -120);
  await expect(grabber).toHaveAttribute("aria-expanded", "true");

  // Raised, the floating search field covers the top of the header, so drag from its bottom padding.
  const header = (await page.locator("header").first().boundingBox())!;
  await touchDrag(page, { x: header.x + 8, y: header.y + header.height - 4 }, 120);
  await expect(grabber).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("heading", { name: "Cover demo" })).toBeVisible();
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
