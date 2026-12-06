import { describe, expect, it } from "vitest";
import { breadcrumbChevrons } from "./branching-breadcrumb-chevrons";
import { breadcrumbOutline } from "./branching-breadcrumb-outline";

const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

function loopCount(path: string) {
  return path.match(/\bZ\b/g)?.length ?? 0;
}

describe("breadcrumbOutline", () => {
  it("retains an inner boundary between parallel lanes connected at both ends", () => {
    const path = breadcrumbOutline([box(0, 0, 40, 10), box(0, 30, 40, 40), box(0, 0, 10, 40), box(30, 0, 40, 40)], 4);
    expect(loopCount(path)).toBe(2);
  });

  it("traces boxes touching only at a corner as separate loops", () => {
    const path = breadcrumbOutline([box(0, 0, 10, 10), box(10, 10, 20, 20)], 4);
    expect(loopCount(path)).toBe(2);
    expect(path).not.toMatch(/NaN|undefined/);
  });
});

describe("breadcrumbChevrons", () => {
  it("centers one chevron on overlapping runs on the same row", () => {
    expect(breadcrumbChevrons([
      { y: 12, start: 0, end: 48 },
      { y: 12, start: 0, end: 24 },
      { y: 36, start: 0, end: 24 },
    ])).toEqual(["translate(24 12)", "translate(12 36)"]);
  });
});
