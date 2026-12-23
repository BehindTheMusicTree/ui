import markUrl from "@behindthemusictree/brand/marks/the-music-tree/the-music-tree-mark.svg";

/** Stand-in for Grow's `TreeMarkIcon`, drawn from the brand mark so it inherits `currentColor`. */
export function GrowTreeMarkDemoIcon() {
  const mask = `url("${markUrl}") center / contain no-repeat`;
  return <span aria-hidden="true" className="inline-block h-3.5 w-3.5 bg-current" style={{ mask, WebkitMask: mask }} />;
}
