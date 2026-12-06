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

function roundedLoop(points: readonly Point[], radius: number): string {
  return points.map((point, index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const start = toward(point, previous, radius);
    const end = toward(point, next, radius);
    return `${index === 0 ? "M" : "L"} ${start.x} ${start.y} Q ${point.x} ${point.y} ${end.x} ${end.y}`;
  }).join(" ") + " Z";
}

/** Trace the box union, including any openings between parallel lanes. */
export function breadcrumbOutline(boxes: readonly OutlineBox[], radius: number): string {
  const xs = [...new Set(boxes.flatMap(({ left, right }) => [left, right]))].sort((a, b) => a - b);
  const ys = [...new Set(boxes.flatMap(({ top, bottom }) => [top, bottom]))].sort((a, b) => a - b);
  const xIndex = new Map(xs.map((x, index) => [x, index]));
  const yIndex = new Map(ys.map((y, index) => [y, index]));
  const stride = xs.length;
  const cells = new Int32Array(stride * ys.length);
  // Mark box corners, then recover coverage with a prefix sum over the compressed grid.
  for (const { left, right, top, bottom } of boxes) {
    const l = xIndex.get(left)!;
    const r = xIndex.get(right)!;
    const t = yIndex.get(top)! * stride;
    const b = yIndex.get(bottom)! * stride;
    cells[t + l]++;
    cells[t + r]--;
    cells[b + l]--;
    cells[b + r]++;
  }
  for (let y = 0; y < ys.length; y++) {
    let run = 0;
    for (let x = 0; x < stride; x++) {
      const at = y * stride + x;
      run += cells[at];
      cells[at] = run + (y > 0 ? cells[at - stride] : 0);
    }
  }

  const directions = [1, stride, -1, -stride];
  const edges = new Map<number, Set<number>>();
  function add(from: number, direction: number) {
    const exits = edges.get(from) ?? new Set<number>();
    exits.add(direction);
    edges.set(from, exits);
  }
  // Orient each exposed edge with filled cells on its right, including edges around holes.
  for (let y = 0; y < ys.length - 1; y++) {
    for (let x = 0; x < stride - 1; x++) {
      const at = y * stride + x;
      if (!cells[at]) continue;
      if (y === 0 || !cells[at - stride]) add(at, 0);
      if (!cells[at + 1]) add(at + 1, 1);
      if (!cells[at + stride]) add(at + stride + 1, 2);
      if (x === 0 || !cells[at - 1]) add(at + stride, 3);
    }
  }

  const loops: string[] = [];
  while (edges.size) {
    const start = edges.keys().next().value!;
    let at = start;
    let direction = edges.get(at)!.values().next().value!;
    const firstDirection = direction;
    const corners: Point[] = [];
    for (;;) {
      const exits = edges.get(at)!;
      exits.delete(direction);
      if (!exits.size) edges.delete(at);
      at += directions[direction];
      const options = edges.get(at);
      // At a corner shared only diagonally, keep the same filled cell on the right.
      const next = [1, 0, 3].map((turn) => (direction + turn) % 4).find((candidate) =>
        options?.has(candidate) || (at === start && candidate === firstDirection),
      )!;
      if (next !== direction) corners.push({ x: xs[at % stride], y: ys[Math.floor(at / stride)] });
      if (at === start && next === firstDirection) break;
      direction = next;
    }
    loops.push(roundedLoop(corners, radius));
  }
  return loops.join(" ");
}
