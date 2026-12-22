import { expect, test } from "@playwright/test";

// Only a real browser has the layout offsets that ignore the collapse transform.
for (const { name, viewport, query, edge } of [
  { name: "sheet", viewport: { width: 390, height: 844 }, query: "", edge: "bottom" },
  { name: "side panel", viewport: { width: 1280, height: 800 }, query: "", edge: "left" },
  { name: "expanded panel", viewport: { width: 1280, height: 800 }, query: "&expanded", edge: "left" },
] as const) {
  test(`a collapsed ${name} reports the inset it covers once open`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(`/?panelCover&insets&collapsed${query}`);
    const obscured = page.getByTestId("obscured-inset");
    const open = page.getByTestId("open-panel-inset");

    await expect(open).toContainText(`"${edge}":`);
    await expect(obscured).toHaveText("{}");
    const whileCollapsed = await open.innerText();
    // A measurement that includes the collapse transform reads zero.
    expect(JSON.parse(whileCollapsed)[edge]).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Toggle collapsed" }).click();
    await expect(obscured).toHaveText(whileCollapsed);
    await expect(open).toHaveText(whileCollapsed);
  });
}
