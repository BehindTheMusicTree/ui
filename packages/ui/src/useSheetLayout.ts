"use client";

import { RefObject, useSyncExternalStore } from "react";
import { isSheetViewport, SHEET_VIEWPORT_ATTRIBUTE, SHEET_VIEWPORT_QUERY } from "./useSheetViewport";

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(SHEET_VIEWPORT_QUERY);
  media.addEventListener("change", onChange);
  // A host sets the attribute from its own state, which does not render the panel again.
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: [SHEET_VIEWPORT_ATTRIBUTE] });
  return () => {
    media.removeEventListener("change", onChange);
    observer.disconnect();
  };
}

// The server cannot know the viewport; `false` keeps the SSR markup on the desktop layout.
function getServerSnapshot(): boolean {
  return false;
}

/** Whether the element lays out as a sheet, following the viewport and the host attribute. */
export function useSheetLayout(ref: RefObject<Element | null>): boolean {
  return useSyncExternalStore(
    subscribe,
    () => (ref.current ? isSheetViewport(ref.current) : window.matchMedia(SHEET_VIEWPORT_QUERY).matches),
    getServerSnapshot,
  );
}
