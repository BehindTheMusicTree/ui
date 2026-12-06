import type { BreadcrumbItem } from "./Breadcrumb";

export interface BreadcrumbRoute {
  occurrenceId: string;
  /** Root first, ending at the shared current location. Keys express equivalence; ids are action targets. */
  items: readonly (BreadcrumbItem & { key: string })[];
}

interface TrieNode {
  key: string;
  children: Map<string, TrieNode>;
  diagramId: number;
}

interface DiagramNode {
  label: BreadcrumbItem["label"];
  targetId: string;
  nextIds: Set<number>;
}

export function buildBranchingBreadcrumb(routes: readonly BreadcrumbRoute[], activeOccurrenceId: string) {
  const firstItems = routes[0]?.items;
  const currentKey = firstItems?.[firstItems.length - 1]?.key;
  const roots = new Map<string, TrieNode>();
  const trieNodes: TrieNode[] = [];
  const occurrenceIds = new Set<string>();
  const triePaths = routes.map(({ occurrenceId, items }) => {
    if (occurrenceIds.has(occurrenceId)) throw new Error("Breadcrumb occurrence ids must be unique");
    occurrenceIds.add(occurrenceId);
    if (currentKey === undefined || items[items.length - 1]?.key !== currentKey) {
      throw new Error("Breadcrumb routes must end at one shared location");
    }
    let siblings = roots;
    return items.map(({ key }, i) => {
      if (key === currentKey && i !== items.length - 1) {
        throw new Error("The current breadcrumb location cannot also be an ancestor");
      }
      let node = siblings.get(key);
      if (!node) {
        node = { key, children: new Map(), diagramId: -1 };
        siblings.set(key, node);
        trieNodes.push(node);
      }
      siblings = node.children;
      return node;
    });
  });
  if (!occurrenceIds.has(activeOccurrenceId)) throw new Error("Breadcrumb active occurrence has no route");

  // Compare entire continuations, not just keys: joining nodes with different exits would invent routes.
  const idBySuffix = new Map<string, number>();
  for (const node of trieNodes.reverse()) {
    const childIds = [...new Set([...node.children.values()].map(({ diagramId }) => diagramId))].sort((a, b) => a - b);
    const signature = JSON.stringify([node.key, childIds]);
    const id = idBySuffix.get(signature) ?? idBySuffix.size;
    idBySuffix.set(signature, id);
    node.diagramId = id;
  }

  const nodes: DiagramNode[] = [];
  const diagramRoutes = routes.map(({ occurrenceId, items }, i) => {
    const path = triePaths[i];
    const nodeIds = path.map(({ diagramId }, j) => {
      const { id, label } = items[j];
      const node = (nodes[diagramId] ??= { targetId: id, label, nextIds: new Set() });
      if (occurrenceId === activeOccurrenceId) {
        node.targetId = id;
        node.label = label;
      }
      if (j < path.length - 1) node.nextIds.add(path[j + 1].diagramId);
      return diagramId;
    });
    return { occurrenceId, nodeIds };
  });

  return {
    roots: [...roots.values()].map(({ diagramId }) => diagramId),
    nodes: nodes.map(({ label, targetId, nextIds }) => ({ label, targetId, nextIds: [...nextIds] })),
    routes: diagramRoutes,
  };
}
