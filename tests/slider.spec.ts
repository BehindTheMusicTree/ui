import { expect, test } from "@playwright/test";

test("the slider previews a captured drag outside its track and commits on release", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByRole("slider", { name: "Year" });
  const committed = page.getByRole("status", { name: "Committed year" });
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 10, box.y - 20);
  await expect(slider).toHaveAttribute("aria-valuenow", "2000");
  await expect(committed).toHaveText("1900");
  await page.mouse.up();
  await expect(committed).toHaveText("2000");
});

test("pressing the thumb off centre keeps the value and the grab offset", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByRole("slider", { name: "Year" });
  await slider.scrollIntoViewIfNeeded();
  const before = Number(await slider.getAttribute("aria-valuenow"));
  const thumb = (await slider.locator("div.size-4").boundingBox())!;
  const x = thumb.x + thumb.width - 1;
  const y = thumb.y + thumb.height / 2;

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.up();
  await expect(slider).toHaveAttribute("aria-valuenow", String(before));

  await page.mouse.down();
  await page.mouse.move(x + 1, y);
  await page.mouse.move(x, y);
  await page.mouse.up();
  await expect(slider).toHaveAttribute("aria-valuenow", String(before));
});

test.describe("touch slider", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("uses the touch target height and commits a tap", async ({ page }) => {
    await page.goto("/");
    const slider = page.getByRole("slider", { name: "Year" });
    await expect(slider).toHaveCSS("height", "44px");
    await slider.tap({ position: { x: 2, y: 22 } });
    await expect(slider).toHaveAttribute("aria-valuenow", "1800");
    await expect(page.getByRole("status", { name: "Committed year" })).toHaveText("1800");
  });

  test("a drag takes focus from a text field without showing the ring", async ({ page }) => {
    await page.goto("/");
    const slider = page.getByRole("slider", { name: "Year" });
    await page.getByRole("textbox").first().focus();
    await slider.scrollIntoViewIfNeeded();
    const box = (await slider.boundingBox())!;
    const y = box.y + box.height / 2;
    const touch = await page.context().newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
      touch.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });

    await send("touchStart", box.x + box.width / 4);
    await send("touchMove", box.x + box.width / 2);
    await send("touchMove", box.x + box.width - 1);
    await send("touchEnd");
    await expect(page.getByRole("status", { name: "Committed year" })).toHaveText("2000");
    await expect(slider).toBeFocused();
    await expect(slider).toHaveCSS("box-shadow", "none");

    await page.keyboard.press("ArrowLeft");
    await expect(slider).toHaveAttribute("aria-valuenow", "1999");
  });
});

test("shows the focus ring for keyboard focus only", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByRole("slider", { name: "Year" });
  await slider.click();
  await expect(slider).toBeFocused();
  await expect(slider).toHaveCSS("box-shadow", "none");

  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(slider).toBeFocused();
  await expect(slider).not.toHaveCSS("box-shadow", "none");
});

for (const hasTouch of [false, true]) {
  test(`slider labels stay apart and inside with ${hasTouch ? "touch" : "a mouse"}`, async ({ browser }) => {
    const page = await browser.newPage({ hasTouch, isMobile: hasTouch, viewport: { width: 390, height: 844 } });
    await page.goto("/");
    for (const [name, count] of [["Year", 3], ["Map date", 6], ["Volume", 2]] as const) {
      const slider = page.getByRole("slider", { name });
      await slider.scrollIntoViewIfNeeded();
      const outer = (await slider.locator("xpath=..").boundingBox())!;
      const expectInside = (box: { x: number; y: number; width: number; height: number }) => {
        expect(box.x).toBeGreaterThanOrEqual(outer.x - 0.5);
        expect(box.x + box.width).toBeLessThanOrEqual(outer.x + outer.width + 0.5);
        expect(box.y).toBeGreaterThanOrEqual(outer.y - 0.5);
        expect(box.y + box.height).toBeLessThanOrEqual(outer.y + outer.height + 0.5);
      };
      const spans = await slider.locator("[data-slider-mark] span").all();
      const labels = (await Promise.all(spans.map(async (span) => (await span.boundingBox())!))).sort((a, b) => a.x - b.x);
      expect(labels).toHaveLength(count);
      labels.forEach(expectInside);
      labels.slice(1).forEach((label, i) => expect(label.x).toBeGreaterThan(labels[i]!.x + labels[i]!.width));

      // Labels wide enough to be pushed inside are off their tick; 1900 and the short end labels are not.
      const centred = { Year: [1900], "Map date": [1900], Volume: [0, 10] }[name];
      const expectCentredOnTicks = async () => {
        for (const value of centred) {
          const mark = slider.locator(`[data-slider-mark="${value}"]`);
          const tick = (await mark.locator("div").boundingBox())!;
          const text = (await mark.locator("span").boundingBox())!;
          expect(Math.abs(text.x + text.width / 2 - (tick.x + tick.width / 2))).toBeLessThan(1);
        }
      };
      await expectCentredOnTicks();
      await slider.evaluate((element) => element.setAttribute("dir", "rtl"));
      await expectCentredOnTicks();
      await slider.evaluate((element) => element.removeAttribute("dir"));

      const bubble = slider.locator("[data-slider-value]");
      const thumb = slider.locator("div.size-4");
      const center = (box: { x: number; width: number }) => box.x + box.width / 2;
      expect(Math.abs(center((await bubble.boundingBox())!) - center((await thumb.boundingBox())!))).toBeLessThan(1);
      for (const key of ["Home", "End"]) {
        await slider.press(key);
        expectInside((await bubble.boundingBox())!);
      }
    }
    await page.close();
  });
}

test("a graduated slider selects uneven stops from the keyboard", async ({ page }) => {
  await page.goto("/");
  const slider = page.getByRole("slider", { name: "Map date" });
  await slider.focus();
  for (const [key, year] of [["ArrowRight", "1901"], ["Home", "-4000"], ["ArrowRight", "-3500"], ["End", "2026"]] as const) {
    await page.keyboard.press(key);
    await expect(slider).toHaveAttribute("aria-valuenow", year);
  }
});
