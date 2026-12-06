"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MdAltRoute, MdHome } from "react-icons/md";
import type { BreadcrumbProps } from "./Breadcrumb";
import { breadcrumbChevrons, type ChevronRun } from "./branching-breadcrumb-chevrons";
import { groupAlternativeRoutes, homeId, layoutBreadcrumb } from "./branching-breadcrumb-layout";
import { buildBranchingBreadcrumb, type BreadcrumbRoute } from "./branching-breadcrumb-model";
import { breadcrumbOutline, type OutlineBox } from "./branching-breadcrumb-outline";
import { breadcrumbCardPaddingClassName } from "./breadcrumb-card";
import { cn } from "./class-name";
import { floatingControlCardRadiusClassName, floatingControlCardShadowClassName } from "./floating-control";

export type { BreadcrumbRoute } from "./branching-breadcrumb-model";

export interface BranchingBreadcrumbProps extends Pick<BreadcrumbProps, "home" | "className" | "onSelect" | "onSelectCurrent"> {
  routes: readonly BreadcrumbRoute[];
  activeOccurrenceId: string;
}

const compactWidth = 480;
const crumb = "inline-flex min-h-6 min-w-6 max-w-36 items-center justify-center whitespace-normal break-words [overflow-wrap:anywhere]";
const action = "cursor-pointer rounded-sm border-none bg-transparent p-0 hover:underline";
const outlineStroke = 1;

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
  const [drawing, setDrawing] = useState<{ chevrons: string[]; outline: string; offsets: Map<number, number> }>({ chevrons: [], outline: "", offsets: new Map() });

  useLayoutEffect(() => {
    const element = grid.current!;
    const nodes = new Map(Array.from(element.querySelectorAll<HTMLElement>("[data-crumb]"), (node) => [Number(node.dataset.crumb), node]));
    const lanes = new Map(Array.from(element.querySelectorAll<HTMLElement>("[data-lane]"), (lane) => [Number(lane.dataset.lane), lane]));
    const cells = new Map(Array.from(element.querySelectorAll<HTMLElement>("[data-crumb-cell]"), (cell) => [Number(cell.dataset.crumbCell), cell]));
    const positions = new Map(layout.positions.map((position) => [position.id, position]));
    const update = () => {
      const origin = element.getBoundingClientRect();
      const styles = getComputedStyle(element);
      const gutter = (parseFloat(styles.columnGap) || 0) / 3;
      const paddingX = parseFloat(styles.paddingLeft) + outlineStroke / 2;
      const paddingY = parseFloat(styles.paddingTop) + outlineStroke / 2;
      const radius = parseFloat(styles.borderTopLeftRadius);
      const boxes = new Map([...nodes].map(([id, node]) => [id, node.getBoundingClientRect()]));
      const mid = (box: DOMRect) => box.top - origin.top + box.height / 2;
      const paddedBottom = (box: DOMRect) => box.bottom - origin.top + paddingY;
      const outlineBoxes: OutlineBox[] = [];
      const tracks = new Map(Array.from(cells, ([id, cell]) => [id, cell.getBoundingClientRect()]));
      const controls = new Map(Array.from(cells, ([id, cell]) => [id, cell.firstElementChild!.getBoundingClientRect()]));
      const offsets = new Map<number, number>();
      const center = (box: DOMRect) => box.left + box.width / 2;
      for (const { from, to, between } of layout.spans) {
        const left = tracks.get(from)!.right;
        const right = tracks.get(to)!.left;
        const occupied = between.reduce((total, id) => total + controls.get(id)!.width, 0);
        const gap = (right - left - occupied) / (between.length + 1);
        let x = left + gap;
        for (const id of between) {
          const { width } = controls.get(id)!;
          offsets.set(id, x + width / 2 - center(tracks.get(id)!));
          x += width + gap;
        }
      }
      const nodeX = (id: number) => center(tracks.get(id)!) - origin.left + (offsets.get(id) ?? 0);
      for (const [id, box] of controls) {
        const x = nodeX(id);
        outlineBoxes.push({
          left: x - box.width / 2 - paddingX,
          right: x + box.width / 2 + paddingX,
          top: box.top - origin.top - paddingY,
          bottom: paddedBottom(box),
        });
      }
      const runs: ChevronRun[] = [];
      const stemWidth = paddingY + 4;
      for (const { from, to, row } of layout.edges) {
        const start = boxes.get(from)!;
        const end = boxes.get(to)!;
        const x1 = nodeX(from) + start.width / 2;
        const x2 = nodeX(to) - end.width / 2;
        const y1 = mid(start);
        const y2 = mid(end);
        const y = mid(lanes.get(row)!.getBoundingClientRect());
        const lead = Math.min(gutter, (x2 - x1) / 3);
        const bend1 = positions.get(from)!.row === row ? x1 + lead : tracks.get(from)!.right - origin.left + gutter;
        const bend2 = positions.get(to)!.row === row ? x2 - lead : tracks.get(to)!.left - origin.left - gutter;
        const laneHalfHeight = Math.min(12, start.height / 2, end.height / 2) + paddingY;
        function horizontal(left: number, right: number, axis: number) {
          outlineBoxes.push({ left: left - 1, right: right + 1, top: axis - laneHalfHeight, bottom: axis + laneHalfHeight });
          runs.push({ angle: 0, axis, start: left, end: right });
        }
        function vertical(axis: number, fromY: number, toY: number, bottom: number) {
          const start = Math.min(fromY, toY);
          const end = Math.max(fromY, toY);
          outlineBoxes.push({ left: axis - stemWidth, right: axis + stemWidth, top: start, bottom });
          runs.push({ angle: fromY < toY ? 90 : 270, axis, start, end });
        }
        const laneBottom = y + laneHalfHeight;
        if (y1 !== y) {
          horizontal(x1, bend1, y1);
          const bottom = y1 > y ? paddedBottom(start) : y2 === y ? paddedBottom(end) : laneBottom;
          vertical(bend1, y1, y, bottom);
        }
        horizontal(y1 === y ? x1 : bend1, y2 === y ? x2 : bend2, y);
        if (y2 !== y) {
          const bottom = y2 > y ? paddedBottom(end) : y1 === y ? paddedBottom(start) : laneBottom;
          vertical(bend2, y, y2, bottom);
          horizontal(bend2, x2, y2);
        }
      }
      setDrawing({ chevrons: breadcrumbChevrons(runs), outline: breadcrumbOutline(outlineBoxes, radius), offsets });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    for (const node of nodes.values()) observer.observe(node);
    for (const lane of lanes.values()) observer.observe(lane);
    for (const cell of cells.values()) observer.observe(cell);
    return () => observer.disconnect();
  }, [layout]);

  return { grid, ...drawing };
}

/** An ancestry diagram with one current location and one button per visible shared segment. */
export function BranchingBreadcrumb({ home, routes, activeOccurrenceId, onSelect, onSelectCurrent, className }: BranchingBreadcrumbProps) {
  const { ref, compact } = useCompactWidth();
  return (
    <nav ref={ref} aria-label="Breadcrumb" className={cn("box-border w-full min-w-0 max-w-full text-xs text-[var(--color-text-muted)]", className)}>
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
  const { grid, chevrons, outline, offsets } = useConnectors(layout);

  function toggle(id: string | null) {
    setExpanded((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <div className="max-h-[40vh] overflow-auto p-2">
      <div ref={grid} className={cn("relative mx-auto grid w-max items-start gap-x-[var(--space-lg,1.5rem)] gap-y-[var(--space-sm,0.5rem)]", breadcrumbCardPaddingClassName, floatingControlCardRadiusClassName)} style={{ gridTemplateRows: `repeat(${layout.rowCount}, minmax(2rem, auto))` }}>
        <svg aria-hidden="true" data-breadcrumb-outline="" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible fill-[var(--color-surface)] stroke-[var(--color-border)]">
          <path d={outline} strokeWidth={outlineStroke} className={floatingControlCardShadowClassName} />
        </svg>
        <svg aria-hidden="true" data-breadcrumb-connectors="" className="pointer-events-none absolute inset-0 h-full w-full fill-none stroke-current">
          {chevrons.map((transform) => (
            <polyline key={transform} transform={transform} points="-2,-3 1,0 -2,3" strokeLinecap="round" strokeLinejoin="round" />
          ))}
        </svg>
        {Array.from({ length: layout.rowCount }, (_, i) => (
          <span key={i} aria-hidden="true" data-lane={i + 1} className="invisible h-6" style={{ gridRow: i + 1, gridColumn: 1 }} />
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
            <div key={id} data-crumb-cell={id} className="relative flex justify-center" style={{ gridColumn: column, gridRow: row }}>
              <div className="flex flex-col items-center" style={{ transform: `translateX(${offsets.get(id) ?? 0}px)` }}>
                {select ? (
                  <button {...attrs} className={cn(attrs.className, action)} type="button" aria-label={isHome ? home.label : undefined} onClick={select}>{label}</button>
                ) : <span {...attrs}>{label}</span>}
                {compact && groups.has(id) && (
                  <button type="button" className={cn(crumb, action)} aria-label="Alternative paths" aria-describedby={attrs.id} aria-expanded={expanded.has(disclosureId)} onClick={() => toggle(disclosureId)}>
                    <MdAltRoute aria-hidden="true" size={16} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
