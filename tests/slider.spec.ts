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
