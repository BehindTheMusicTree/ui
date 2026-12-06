import { describe, expect, it } from "vitest";
import { buildBranchingBreadcrumb, type BreadcrumbRoute } from "./branching-breadcrumb-model";

const route = (occurrenceId: string, ...keys: string[]): BreadcrumbRoute => ({
  occurrenceId,
  items: keys.map((key) => ({ key, id: `${occurrenceId}:${key}`, label: key })),
});

function paths(routes: BreadcrumbRoute[], active: string) {
  const diagram = buildBranchingBreadcrumb(routes, active);
  return {
    diagram,
    paths: diagram.routes.map(({ nodeIds }) => nodeIds.map((id) => diagram.nodes[id].label)),
  };
}

describe("buildBranchingBreadcrumb", () => {
  it("shares the origin and suffix, targeting the active occurrence on shared segments", () => {
    const { diagram, paths: labels } = paths([
      route("one", "origin", "A", "shared", "current"),
      route("two", "origin", "B", "shared", "current"),
    ], "two");
    expect(labels).toEqual([
      ["origin", "A", "shared", "current"],
      ["origin", "B", "shared", "current"],
    ]);
    const [one, two] = diagram.routes.map(({ nodeIds }) => nodeIds);
    expect(one[0]).toBe(two[0]);
    expect(one[1]).not.toBe(two[1]);
    expect(one.slice(2)).toEqual(two.slice(2));
    expect(diagram.nodes.map(({ targetId }) => targetId).sort()).toEqual([
      "one:A", "two:B", "two:current", "two:origin", "two:shared",
    ]);
    expect(diagram.nodes[one[0]].nextIds).toEqual([one[1], two[1]]);
    expect(diagram.nodes[two[1]].nextIds).toEqual([two[2]]);
  });

  it("does not merge equal keys when that would invent crossover routes", () => {
    const { diagram } = paths([
      route("one", "A", "same", "C", "current"),
      route("two", "B", "same", "D", "current"),
      route("three", "B", "other", "current"),
    ], "three");
    const [one, two, three] = diagram.routes.map(({ nodeIds }) => nodeIds);
    expect(diagram.roots).toEqual([one[0], two[0]]);
    expect(two[0]).toBe(three[0]);
    expect(one[1]).not.toBe(two[1]);
    expect(diagram.nodes[one[1]].nextIds).toEqual([one[2]]);
    expect(diagram.nodes[two[1]].nextIds).toEqual([two[2]]);
    expect(one[one.length - 1]).toBe(three[three.length - 1]);
  });

  it("joins branches of unequal depth without duplicating their shared endpoint", () => {
    const { diagram } = paths([
      route("short", "origin", "current"),
      route("long", "origin", "parent", "current"),
    ], "short");
    const [short, long] = diagram.routes.map(({ nodeIds }) => nodeIds);
    expect(short).toEqual([long[0], long[2]]);
    expect(diagram.nodes[short[0]].nextIds).toEqual([short[1], long[1]]);
    expect(diagram.nodes[long[1]].nextIds).toEqual([short[1]]);
  });

  it("does not conflate distinct keys with identical labels", () => {
    const routes = [route("one", "A", "current"), route("two", "B", "current")]
      .map((entry) => ({ ...entry, items: entry.items.map((item) => ({ ...item, label: "same" })) }));
    expect(buildBranchingBreadcrumb(routes, "one").nodes).toHaveLength(3);
  });

  it("rejects inputs that cannot describe one focused location", () => {
    expect(() => buildBranchingBreadcrumb([], "missing")).toThrow();
    expect(() => buildBranchingBreadcrumb([route("one", "A")], "missing")).toThrow();
    expect(() => buildBranchingBreadcrumb([route("one", "A"), route("two", "B")], "one")).toThrow();
    expect(() => buildBranchingBreadcrumb([route("one", "A"), route("one", "A")], "one")).toThrow();
  });
});
