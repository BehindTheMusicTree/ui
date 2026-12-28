import { expect, test, type Locator } from "@playwright/test";

function chevrons(demo: Locator) {
  return demo.locator("[data-breadcrumb-connectors] polyline");
}

async function outlineCoverage(demo: Locator) {
  return demo.evaluate((element) => {
    const outline = element.querySelector<SVGPathElement>("[data-breadcrumb-outline] path");
    if (!outline) return null;
    const svg = outline.ownerSVGElement!;
    const origin = svg.getBoundingClientRect();
    const { paddingTop, rowGap } = getComputedStyle(svg.parentElement!);
    const box = (node: Element) => node.getBoundingClientRect();
    const inside = (x: number, y: number) => outline.isPointInFill(new DOMPoint(x - origin.left, y - origin.top));
    const controls = [...element.querySelectorAll('[data-crumb], button[aria-label="Alternative paths"]')];
    const home = box(element.querySelector('[aria-label="All genres"]')!);
    const current = box(element.querySelector('[aria-current="page"]')!);
    const lower = controls.find((node) => node.textContent === "Parent A");
    const lowerY = lower ? (box(lower).top + box(lower).bottom) / 2 : null;
    const upper = controls.find((node) => node.textContent === "Parent B");
    const gap = lower && upper ? { x: (box(lower).left + box(lower).right) / 2, y: (box(lower).top + box(upper).bottom) / 2 } : null;
    const arrows = [...element.querySelectorAll<SVGPolylineElement>("[data-breadcrumb-connectors] polyline")];
    const fork = controls.find((node) => node.textContent === "Origin");
    const join = controls.find((node) => node.textContent === "Shared genre");
    const cell = (node: Element) => box(node.closest("[data-crumb-cell]")!);
    function coversLowerElbows() {
      if (!lower || !fork || !join) return false;
      const lowerFoot = box(lower).bottom + parseFloat(paddingTop) - 1;
      const leftElbow = (cell(fork).right + cell(lower).left) / 2;
      const rightElbow = (cell(lower).right + cell(join).left) / 2;
      return inside(leftElbow, lowerFoot) && inside(rightElbow, lowerFoot);
    }
    return {
      rowGap,
      coversLowerElbows: coversLowerElbows(),
      horizontalChevronsOnly: arrows.length > 0 && arrows.every((arrow) => {
        const transform = arrow.getCTM()!;
        return transform.a > 0 && Math.abs(transform.b) < 0.001;
      }),
      leavesGap: gap !== null && !inside(gap.x, gap.y),
      enclosesChevrons: arrows.length > 0 && arrows.every((arrow) => {
        const { left, right, top, bottom } = box(arrow);
        return inside(left, top) && inside(right, bottom);
      }),
      enclosesControls: controls.every((node) => {
        const { left, right, top, bottom } = box(node);
        return inside(left, top) && inside(right, top) && inside(right, bottom) && inside(left, bottom);
      }),
      extendsBelowHome: lowerY !== null && inside((home.left + home.right) / 2, lowerY),
      extendsBelowCurrent: lowerY !== null && inside((current.left + current.right) / 2, lowerY),
    };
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
  await expect(demo.locator("[data-breadcrumb-connectors] path, [data-breadcrumb-connectors] line")).toHaveCount(0);
  expect((await a.boundingBox())!.y).toBeGreaterThan((await b.boundingBox())!.y);
  await expect.poll(() => outlineCoverage(demo)).toEqual({
    rowGap: "8px",
    coversLowerElbows: true,
    horizontalChevronsOnly: true,
    enclosesControls: true,
    enclosesChevrons: true,
    leavesGap: true,
    extendsBelowHome: false,
    extendsBelowCurrent: false,
  });
});

test("pointer input passes through the empty space around the branching trail", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Branching breadcrumb demo" });
  const nav = demo.getByRole("navigation", { name: "Breadcrumb" });
  const parent = demo.getByRole("button", { name: "Parent A" });
  await parent.scrollIntoViewIfNeeded();
  const hitsTrail = (x: number, y: number) =>
    nav.evaluate((element, point) => element.contains(document.elementFromPoint(point.x, point.y)), { x, y });

  const trail = (await nav.boundingBox())!;
  expect(await hitsTrail(trail.x + 2, trail.y + trail.height / 2)).toBe(false);
  const target = (await parent.boundingBox())!;
  expect(await hitsTrail(target.x + target.width / 2, target.y + target.height / 2)).toBe(true);
});

test("the linear trail stays clickable inside a parent that lets pointer input through", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Breadcrumb", exact: true }).first();
  await nav.scrollIntoViewIfNeeded();
  await nav.evaluate((element) => { element.parentElement!.style.pointerEvents = "none"; });
  const box = (await nav.boundingBox())!;
  const hitsTrail = await nav.evaluate(
    (element, point) => element.contains(document.elementFromPoint(point.x, point.y)),
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(hitsTrail).toBe(true);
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
  await expect.poll(() => outlineCoverage(demo)).toMatchObject({ enclosesControls: true, enclosesChevrons: true });
  const compactArrows = await chevrons(demo).count();
  await disclosure.press("Enter");
  await expect(disclosure).toBeFocused();
  await expect(disclosure).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => chevrons(demo).count()).toBeGreaterThan(compactArrows);
  await expect.poll(() => outlineCoverage(demo)).toMatchObject({ enclosesControls: true, enclosesChevrons: true, horizontalChevronsOnly: true, leavesGap: true });
  await alternate.click();
  await expect(demo.getByRole("status")).toHaveText("Selected: parent-a");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("the wide Breton example fits and uses a tighter version of the linear card", async ({ page }) => {
  await page.setViewportSize({ width: 1152, height: 900 });
  await page.goto("/");
  const linear = page.getByRole("navigation", { name: "Breadcrumb", exact: true }).first();
  const demo = page.getByRole("region", { name: "Breton folk music example" });
  const outline = demo.locator("[data-breadcrumb-outline] path");
  await expect(outline).toHaveAttribute("d", /Z$/);
  const { padding: branchingPadding, ...branchingStyle } = await outline.evaluate((path) => {
    const grid = path.closest("svg")!.parentElement!;
    const viewport = grid.parentElement!;
    const style = getComputedStyle(path);
    return {
      fits: viewport.scrollWidth === viewport.clientWidth,
      padding: getComputedStyle(grid).padding,
      borderColor: style.stroke,
      borderWidth: style.strokeWidth,
      background: style.fill,
      shadow: style.filter,
    };
  });
  const { padding: linearPadding, ...linearStyle } = await linear.evaluate((nav) => {
    const style = getComputedStyle(nav);
    return {
      fits: true,
      padding: style.padding,
      borderColor: style.borderTopColor,
      borderWidth: style.borderTopWidth,
      background: style.backgroundColor,
      shadow: style.filter,
    };
  });
  expect(branchingPadding).toBe("2px 8px");
  expect(linearPadding).toBe("4px 10px");
  expect(branchingStyle).toEqual(linearStyle);
});

test("the shorter Celtic lane distributes its nodes between the fork and the junction", async ({ page }) => {
  await page.setViewportSize({ width: 1152, height: 900 });
  await page.goto("/");
  const demo = page.getByRole("region", { name: "Breton folk music example" });
  await expect(chevrons(demo).first()).toBeVisible();
  const gaps = await demo.evaluate((element) => {
    const labels = ["music of Europe", "Celtic music", "Celtic folk music", "Breton folk music"];
    const crumbs = [...element.querySelectorAll("[data-crumb]")];
    const boxes = labels.map((label) => crumbs.find((crumb) => crumb.textContent === label)!.getBoundingClientRect());
    return boxes.slice(1).map(({ left }, index) => left - boxes[index].right);
  });
  expect(Math.min(...gaps)).toBeGreaterThan(0);
  expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1);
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
