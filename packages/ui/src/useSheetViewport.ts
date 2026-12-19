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

/**
 * Attribute a host sets on an ancestor to lay out its DetailPanels as bottom sheets at any width, for hosts that
 * tell a phone in landscape apart from a desktop with their own media query.
 */
export const SHEET_VIEWPORT_ATTRIBUTE = "data-sheet-viewport";

/** Whether an element lays out as a sheet: below `md`, or inside a host that sets `SHEET_VIEWPORT_ATTRIBUTE`. */
export function isSheetViewport(element: Element): boolean {
  return window.matchMedia(SHEET_VIEWPORT_QUERY).matches || element.parentElement?.closest(`[${SHEET_VIEWPORT_ATTRIBUTE}]`) != null;
}

/** Whether the viewport is below `md`, where DetailPanel is a bottom sheet. Ignores `SHEET_VIEWPORT_ATTRIBUTE` hosts. */
export function useSheetViewport(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
