"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MdAltRoute, MdHome } from "react-icons/md";
import type { BreadcrumbProps } from "./Breadcrumb";
import { groupAlternativeRoutes, homeId, layoutBreadcrumb } from "./branching-breadcrumb-layout";
import { buildBranchingBreadcrumb, type BreadcrumbRoute } from "./branching-breadcrumb-model";
import { cn } from "./class-name";
import { floatingControlCardClassName } from "./floating-control";

export type { BreadcrumbRoute } from "./branching-breadcrumb-model";

export interface BranchingBreadcrumbProps extends Pick<BreadcrumbProps, "home" | "className" | "onSelect" | "onSelectCurrent"> {
  routes: readonly BreadcrumbRoute[];
  activeOccurrenceId: string;
}

const compactWidth = 480;
const crumb = "inline-flex min-h-6 min-w-6 max-w-36 items-center justify-center whitespace-normal break-words [overflow-wrap:anywhere]";
const action = "cursor-pointer rounded-sm border-none bg-transparent p-0 hover:underline";

function useCompactWidth() {
  const ref = useRef<HTMLElement>(null);
  const [compact, setCompact] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current!;
    const update = () => setCompact(element.clientWidth < compactWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, compact };
}

function useConnectors(layout: ReturnType<typeof layoutBreadcrumb>) {
  const grid = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<string[]>([]);

  useLayoutEffect(() => {
    const element = grid.current!;
    const nodes = new Map(Array.from(element.querySelectorAll<HTMLElement>("[data-crumb]"), (node) => [Number(node.dataset.crumb), node]));
    const lanes = new Map(Array.from(element.querySelectorAll<HTMLElement>("[data-lane]"), (lane) => [Number(lane.dataset.lane), lane]));
    const update = () => {
      const origin = element.getBoundingClientRect();
      const gutter = (parseFloat(getComputedStyle(element).columnGap) || 0) / 3;
      const boxes = new Map([...nodes].map(([id, node]) => [id, node.getBoundingClientRect()]));
      const mid = (box: DOMRect) => box.top - origin.top + box.height / 2;
      setPaths(layout.edges.map(({ from, to, row }) => {
        const start = boxes.get(from)!;
        const end = boxes.get(to)!;
        const x1 = start.right - origin.left;
        const x2 = end.left - origin.left;
        const y1 = mid(start);
        const y2 = mid(end);
        const y = mid(lanes.get(row)!.getBoundingClientRect());
        return `M ${x1} ${y1} H ${x1 + gutter} V ${y} H ${x2 - gutter} V ${y2} H ${x2}`;
      }));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    for (const node of nodes.values()) observer.observe(node);
    for (const lane of lanes.values()) observer.observe(lane);
    return () => observer.disconnect();
  }, [layout]);

  return { grid, paths };
}

/** An ancestry diagram with one current location and one button per visible shared segment. */
export function BranchingBreadcrumb({ home, routes, activeOccurrenceId, onSelect, onSelectCurrent, className }: BranchingBreadcrumbProps) {
  const { ref, compact } = useCompactWidth();
  return (
    <nav ref={ref} aria-label="Breadcrumb" className={cn(floatingControlCardClassName, "box-border w-full min-w-0 max-w-full text-xs text-[var(--color-text-muted)]", className)}>
      <BranchingTrail key={activeOccurrenceId} {...{ home, routes, activeOccurrenceId, onSelect, onSelectCurrent, compact }} />
    </nav>
  );
}

function BranchingTrail({ home, routes, activeOccurrenceId, onSelect, onSelectCurrent, compact }: BranchingBreadcrumbProps & { compact: boolean }) {
  const baseId = useId();
  const diagram = useMemo(() => buildBranchingBreadcrumb(routes, activeOccurrenceId), [routes, activeOccurrenceId]);
  const active = diagram.routes.find(({ occurrenceId }) => occurrenceId === activeOccurrenceId)!;
  const currentId = active.nodeIds[active.nodeIds.length - 1];
  const groups = useMemo(() => groupAlternativeRoutes(diagram.routes, active), [diagram, active]);
  const [expanded, setExpanded] = useState<ReadonlySet<string | null>>(() => new Set());
  const layout = useMemo(() => {
    const shown = new Set([activeOccurrenceId]);
    for (const [anchor, alternatives] of groups) {
      if (expanded.has(anchor === homeId ? null : diagram.nodes[anchor].targetId)) {
        for (const id of alternatives) shown.add(id);
      }
    }
    const visible = compact ? diagram.routes.filter(({ occurrenceId }) => shown.has(occurrenceId)) : diagram.routes;
    return layoutBreadcrumb(visible, activeOccurrenceId);
  }, [activeOccurrenceId, compact, diagram, expanded, groups]);
  const { grid, paths } = useConnectors(layout);

  function toggle(id: string | null) {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <div className="max-h-[40vh] overflow-auto px-2.5 py-1">
      <div ref={grid} className="relative mx-auto grid w-max items-center gap-x-[var(--space-lg,1.5rem)]" style={{ gridTemplateRows: `repeat(${layout.rowCount}, minmax(2rem, auto))` }}>
        <svg aria-hidden="true" data-breadcrumb-connectors="" className="pointer-events-none absolute inset-0 h-full w-full fill-none stroke-current">
          {paths.map((path, i) => <path key={i} d={path} />)}
        </svg>
        {Array.from({ length: layout.rowCount }, (_, i) => (
          <span key={i} aria-hidden="true" data-lane={i + 1} className="invisible" style={{ gridRow: i + 1, gridColumn: 1 }} />
        ))}
        {layout.positions.map(({ id, row, column }) => {
          const isHome = id === homeId;
          const node = diagram.nodes[id];
          const label = isHome ? <MdHome aria-hidden="true" size={14} /> : node.label;
          const current = id === currentId;
          const disclosureId = isHome ? null : node.targetId;
          const select = isHome ? home.onSelect : current ? onSelectCurrent : () => onSelect(node.targetId);
          const attrs = {
            id: `${baseId}-${id}`,
            "data-crumb": id,
            "aria-current": current ? "page" as const : undefined,
            className: cn(crumb, current && "font-semibold text-[var(--color-text)]"),
          };
          return (
            <div key={id} className="relative flex flex-col items-center" style={{ gridColumn: column, gridRow: row }}>
              {select ? (
                <button {...attrs} className={cn(attrs.className, action)} type="button" aria-label={isHome ? home.label : undefined} onClick={select}>{label}</button>
              ) : <span {...attrs}>{label}</span>}
              {compact && groups.has(id) && (
                <button type="button" className={cn(crumb, action)} aria-label="Alternative paths" aria-describedby={attrs.id} aria-expanded={expanded.has(disclosureId)} onClick={() => toggle(disclosureId)}>
                  <MdAltRoute aria-hidden="true" size={16} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
