export interface ChevronRun {
  y: number;
  start: number;
  end: number;
}

export function breadcrumbChevrons(runs: readonly ChevronRun[]): string[] {
  const tracks = new Map<number, ChevronRun[]>();
  for (const run of runs) {
    const track = tracks.get(run.y) ?? [];
    track.push(run);
    tracks.set(run.y, track);
  }
  const transforms: string[] = [];
  function place({ y, start, end }: ChevronRun) {
    if (end - start < 8) return;
    transforms.push(`translate(${(start + end) / 2} ${y})`);
  }
  for (const track of tracks.values()) {
    track.sort((a, b) => a.start - b.start);
    let run = { ...track[0] };
    for (const next of track.slice(1)) {
      if (next.start <= run.end) run.end = Math.max(run.end, next.end);
      else {
        place(run);
        run = { ...next };
      }
    }
    place(run);
  }
  return transforms;
}
