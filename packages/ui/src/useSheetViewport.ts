"use client";

import { useSyncExternalStore } from "react";

// Matches the `max-md:` breakpoint, below which DetailPanel renders as a bottom sheet.
export const SHEET_VIEWPORT_QUERY = "(max-width: 47.999rem)";

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(SHEET_VIEWPORT_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSnapshot(): boolean {
  return window.matchMedia(SHEET_VIEWPORT_QUERY).matches;
}

// The server cannot know the viewport; `false` keeps the SSR markup on the desktop layout.
function getServerSnapshot(): boolean {
  return false;
}

/** Whether the viewport is below `md`, where DetailPanel is a bottom sheet. */
export function useSheetViewport(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
