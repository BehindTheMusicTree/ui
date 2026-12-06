import { expect, test, type Locator } from "@playwright/test";

const activeEdges = ["Home → Origin", "Origin → Parent B", "Parent B → Shared genre"];
const allEdges = [...activeEdges, "Origin → Parent A", "Parent A → Shared genre"].sort();

async function connectorEndpoints(demo: Locator) {
  return demo.evaluate((element) => {
    const svg = element.querySelector<SVGSVGElement>("[data-breadcrumb-connectors]")!;
    const bounds = svg.getBoundingClientRect();
    const crumbs = Array.from(element.querySelectorAll("[data-crumb]"), (crumb) => {
      const box = crumb.getBoundingClientRect();
      return {
        label: crumb.getAttribute("aria-label") ?? crumb.textContent?.trim(),
        left: box.left - bounds.left,
        right: box.right - bounds.left,
        middle: box.top - bounds.top + box.height / 2,
      };
    });
    const near = (a: number, b: number) => Math.abs(a - b) < 0.75;
    return Array.from(svg.querySelectorAll("path"), (path) => {
      const start = path.getPointAtLength(0);
      const end = path.getPointAtLength(path.getTotalLength());
      const from = crumbs.find(({ right, middle }) => near(right, start.x) && near(middle, start.y));
      const to = crumbs.find(({ left, middle }) => near(left, end.x) && near(middle, end.y));
      return `${from?.label === "All genres" ? "Home" : from?.label} → ${to?.label}`;
    }).sort();
  });
}

test("wide ancestry shares one origin and endpoint with two connected lanes", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Branching breadcrumb demo" });
  const a = demo.getByRole("button", { name: "Parent A" });
  const b = demo.getByRole("button", { name: "Parent B" });
  await expect(a).toBeVisible();
  await expect(b).toBeVisible();
  await expect(demo.getByRole("button", { name: "Origin" })).toHaveCount(1);
  await expect(demo.getByRole("button", { name: "Shared genre" })).toHaveCount(1);
  await expect.poll(() => connectorEndpoints(demo)).toEqual(allEdges);
  expect((await a.boundingBox())!.y).toBeGreaterThan((await b.boundingBox())!.y);
});

test("the 375px layout discloses an alternate connector at the active fork", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Branching breadcrumb demo" });
  const disclosure = demo.getByRole("button", { name: "Alternative paths" });
  const alternate = demo.getByRole("button", { name: "Parent A" });
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  await expect(disclosure).toHaveAccessibleDescription("Origin");
  await expect(demo.getByRole("button", { name: "Parent B" })).toBeVisible();
  await expect(alternate).toHaveCount(0);
  await expect.poll(() => connectorEndpoints(demo)).toEqual([...activeEdges].sort());
  await disclosure.press("Enter");
  await expect(disclosure).toBeFocused();
  await expect(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => connectorEndpoints(demo)).toEqual(allEdges);
  await alternate.click();
  await expect(demo.getByRole("status")).toHaveText("Selected: parent-a");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("the Breton example reveals alternatives at two separate forks", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Breton folk music example" });
  const breadcrumb = demo.getByRole("navigation", { name: "Breadcrumb" });
  const forks = breadcrumb.getByRole("button", { name: "Alternative paths" });
  const celtic = breadcrumb.getByRole("button", { name: "Celtic folk music", exact: true });
  const brittany = breadcrumb.getByRole("button", { name: "music of Brittany", exact: true });
  await expect(forks).toHaveCount(2);
  await expect(forks.nth(0)).toHaveAccessibleDescription("music of Europe");
  await expect(forks.nth(1)).toHaveAccessibleDescription("music of France");
  await expect(celtic).toHaveCount(0);
  await expect(brittany).toHaveCount(0);
  await forks.nth(1).click();
  await expect(brittany).toBeVisible();
  await expect(celtic).toHaveCount(0);
  await forks.nth(0).click();
  await expect(celtic).toBeVisible();
  await expect(breadcrumb.getByRole("button", { name: "Breton folk music", exact: true })).toHaveCount(1);
  await celtic.click();
  await expect(demo.getByRole("status")).toHaveText("Selected: celtic: Celtic folk music");
  await demo.getByRole("button", { name: "Fictional Celtic path" }).click();
  await expect(celtic).toBeVisible();
  await expect(brittany).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
