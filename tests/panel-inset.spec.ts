import { expect, test } from "@playwright/test";

// Only a real browser has the layout offsets that ignore the collapse transform.
for (const { viewport, edge } of [
  { viewport: { width: 390, height: 844 }, edge: "bottom" },
  { viewport: { width: 1280, height: 800 }, edge: "left" },
]) {
  test(`a collapsed panel reports the inset it covers once open, ${edge}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/?panelCover&insets&collapsed");
    const obscured = page.getByTestId("obscured-inset");
    const open = page.getByTestId("open-panel-inset");

    await expect(open).toContainText(`"${edge}":`);
    await expect(obscured).toHaveText("{}");
    const whileCollapsed = await open.innerText();

    await page.getByRole("button", { name: "Toggle collapsed" }).click();
    await expect(obscured).toHaveText(whileCollapsed);
    await expect(open).toHaveText(whileCollapsed);
  });
}
