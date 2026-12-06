export interface ChevronRun {
  angle: 0 | 90 | 270;
  axis: number;
  start: number;
  end: number;
}

export function breadcrumbChevrons(runs: readonly ChevronRun[]): string[] {
  const tracks = new Map<string, ChevronRun[]>();
  for (const run of runs) {
    const key = `${run.angle}:${run.axis}`;
    const track = tracks.get(key) ?? [];
    track.push(run);
    tracks.set(key, track);
  }
  const transforms: string[] = [];
  function place({ angle, axis, start, end }: ChevronRun) {
    const length = end - start;
    if (length < 8) return;
    const along = (start + end) / 2;
    const coordinates = angle === 0 ? `${along} ${axis}` : `${axis} ${along}`;
    transforms.push(`translate(${coordinates}) rotate(${angle})`);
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
