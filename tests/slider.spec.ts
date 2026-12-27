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
});
