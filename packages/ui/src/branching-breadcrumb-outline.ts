interface Point {
  x: number;
  y: number;
}

export interface OutlineBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function toward(point: Point, neighbor: Point, radius: number): Point {
  const distance = Math.min(radius, (Math.abs(neighbor.x - point.x) + Math.abs(neighbor.y - point.y)) / 2);
  return {
    x: point.x + Math.sign(neighbor.x - point.x) * distance,
    y: point.y + Math.sign(neighbor.y - point.y) * distance,
  };
}

/** Trace the top and bottom envelopes of the connected diagram, leaving no holes between lanes. */
export function breadcrumbOutline(boxes: readonly OutlineBox[], radius: number): string {
  const events = new Map<number, { enter: OutlineBox[]; leave: OutlineBox[] }>();
  function eventAt(x: number) {
    const event = events.get(x) ?? { enter: [], leave: [] };
    events.set(x, event);
    return event;
  }
  for (const box of boxes) {
    eventAt(box.left).enter.push(box);
    eventAt(box.right).leave.push(box);
  }

  const columns = [...events].sort(([a], [b]) => a - b);
  const active = new Set<OutlineBox>();
  const top: Point[] = [];
  const bottom: Point[] = [];
  function step(side: Point[], x: number, y: number) {
    const previous = side[side.length - 1];
    if (previous?.y === y) return;
    if (previous) side.push({ x, y: previous.y });
    side.push({ x, y });
  }
  for (const [x, { enter, leave }] of columns.slice(0, -1)) {
    for (const box of leave) active.delete(box);
    for (const box of enter) active.add(box);
    let upper = Infinity;
    let lower = -Infinity;
    for (const box of active) {
      upper = Math.min(upper, box.top);
      lower = Math.max(lower, box.bottom);
    }
    if (!active.size) throw new Error("Breadcrumb outline must enclose a connected diagram");
    step(top, x, upper);
    step(bottom, x, lower);
  }
  if (!top.length) return "";
  const right = columns[columns.length - 1][0];
  const points = [
    ...top, { x: right, y: top[top.length - 1].y },
    { x: right, y: bottom[bottom.length - 1].y }, ...bottom.reverse(),
  ];
  return points.map((point, index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const start = toward(point, previous, radius);
    const end = toward(point, next, radius);
    return `${index === 0 ? "M" : "L"} ${start.x} ${start.y} Q ${point.x} ${point.y} ${end.x} ${end.y}`;
  }).join(" ") + " Z";
}
