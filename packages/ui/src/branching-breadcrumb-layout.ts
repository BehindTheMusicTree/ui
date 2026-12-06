import type { buildBranchingBreadcrumb } from "./branching-breadcrumb-model";

type Diagram = ReturnType<typeof buildBranchingBreadcrumb>;

// A virtual home node lets the same layout handle routes with no shared first item.
export const homeId = -1;

export function groupAlternativeRoutes(routes: Diagram["routes"], active: Diagram["routes"][number]) {
  const groups = new Map<number, string[]>();
  for (const route of routes) {
    if (route === active) continue;
    const fork = route.nodeIds.findIndex((id, i) => id !== active.nodeIds[i]);
    if (fork < 0) continue;
    const anchor = fork === 0 ? homeId : route.nodeIds[fork - 1];
    const group = groups.get(anchor) ?? [];
    group.push(route.occurrenceId);
    groups.set(anchor, group);
  }
  return groups;
}

export function layoutBreadcrumb(routes: Diagram["routes"], activeOccurrenceId: string) {
  const active = routes.find(({ occurrenceId }) => occurrenceId === activeOccurrenceId)!;
  const positions = new Map([[homeId, { id: homeId, row: 1, column: 1 }]]);
  const edges = new Map<string, { from: number; to: number; row: number }>();
  let rowCount = 0;

  // Allocate the active lane first; an alternate shortcut may contribute an edge but no new nodes.
  for (const { nodeIds } of [active, ...routes.filter((route) => route !== active)]) {
    let from = homeId;
    const row = rowCount + 1;
    for (const to of nodeIds) {
      if (!positions.has(to)) positions.set(to, { id: to, row, column: 0 });
      const key = `${from}:${to}`;
      if (!edges.has(key)) {
        edges.set(key, { from, to, row });
        rowCount = row;
      }
      from = to;
    }
  }

  // Suffix ids are allocated bottom-up, so every node precedes its successors in this traversal.
  const outgoing = new Map<number, number[]>();
  const incoming = new Map<number, number>();
  for (const { from, to } of edges.values()) {
    const children = outgoing.get(from) ?? [];
    children.push(to);
    outgoing.set(from, children);
    incoming.set(to, (incoming.get(to) ?? 0) + 1);
  }
  const order = [homeId, ...[...positions.keys()].filter((id) => id !== homeId).sort((a, b) => b - a)];
  for (const id of order) {
    for (const child of outgoing.get(id) ?? []) {
      const position = positions.get(child)!;
      position.column = Math.max(position.column, positions.get(id)!.column + 1);
    }
  }

  const spans: { from: number; to: number; between: number[] }[] = [];
  const isAnchor = (id: number) => incoming.get(id) !== 1 || outgoing.get(id)?.length !== 1;
  for (const from of order.filter(isAnchor)) {
    for (let to of outgoing.get(from) ?? []) {
      const between: number[] = [];
      while (!isAnchor(to)) {
        between.push(to);
        to = outgoing.get(to)![0];
      }
      if (between.length) spans.push({ from, to, between });
    }
  }

  return {
    rowCount,
    spans,
    positions: [...positions.values()].sort((a, b) => a.column - b.column || a.row - b.row),
    edges: [...edges.values()],
  };
}
