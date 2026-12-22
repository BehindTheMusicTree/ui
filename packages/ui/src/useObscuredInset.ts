"use client";

import { RefObject, useEffect, useState } from "react";
import { visibleSheetHeight } from "./sheet-geometry";
import { isSheetViewport } from "./useSheetViewport";

export interface ObscuredInset {
  left?: number;
  right?: number;
  bottom?: number;
}

type Edge = "left" | "right" | "bottom";

function coveredEdge(panel: HTMLElement): Edge {
  const edge = window.getComputedStyle(panel).getPropertyValue("--detail-panel-obscured-edge").trim();
  if (edge && edge !== "left" && edge !== "right" && edge !== "bottom") {
    throw new Error(`Invalid --detail-panel-obscured-edge: ${edge}`);
  }
  if (edge === "bottom" || (!edge && panel.dataset.sheet === "true" && isSheetViewport(panel))) return "bottom";
  if (edge === "right" || (!edge && panel.dataset.side === "right")) return "right";
  return "left";
}

function measure(panel: HTMLElement): ObscuredInset {
  const canvas = panel.offsetParent;
  if (!canvas || panel.dataset.collapsed === "true") return {};
  const panelRect = panel.getBoundingClientRect();
  const canvasRect = canvas.getBoundingClientRect();
  switch (coveredEdge(panel)) {
    case "bottom":
      return { bottom: Math.max(0, Math.round(canvasRect.bottom - panelRect.top)) };
    case "right":
      return { right: Math.max(0, Math.round(canvasRect.right - panelRect.left)) };
    case "left":
      return { left: Math.max(0, Math.round(panelRect.right - canvasRect.left)) };
  }
}

/**
 * One-time read of what `useOpenPanelInset` reports, for use at the time of an action: the hook's value
 * arrives one render after mount. A `null` or unrendered panel covers nothing. Unlike the hook, which holds
 * the last settled value, a read while a sheet is being resized returns its height at that instant.
 */
export function measureOpenPanelInset(panel: HTMLElement | null): ObscuredInset {
  // Layout offsets ignore the collapse transform, so this is the space the panel covers once open.
  if (!panel) return {};
  const canvas = panel.offsetParent;
  if (!(canvas instanceof HTMLElement)) return {};
  switch (coveredEdge(panel)) {
    case "bottom":
      // A dragged sheet moves by transform, which layout offsets ignore.
      if (panel.hasAttribute("data-sheet-resizing")) return { bottom: Math.max(0, Math.round(visibleSheetHeight(panel, canvas))) };
      return { bottom: Math.max(0, canvas.clientHeight - panel.offsetTop) };
    case "right":
      return { right: Math.max(0, canvas.clientWidth - panel.offsetLeft) };
    case "left":
      return { left: Math.max(0, panel.offsetLeft + panel.offsetWidth) };
  }
}

function sameInset(a: ObscuredInset, b: ObscuredInset): boolean {
  return a.left === b.left && a.right === b.right && a.bottom === b.bottom;
}

function useMeasuredInset(ref: RefObject<HTMLElement | null>, measureInset: (panel: HTMLElement) => ObscuredInset): ObscuredInset {
  const [inset, setInset] = useState<ObscuredInset>({});

  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const update = () => {
      // A sheet resize writes the panel's height every frame; its settled rest is measured once the marker is removed.
      if (panel.hasAttribute("data-sheet-resizing")) return;
      const next = measureInset(panel);
      setInset((current) => (sameInset(current, next) ? current : next));
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(panel);
    if (panel.offsetParent) observer.observe(panel.offsetParent);
    const mutations = new MutationObserver(update);
    mutations.observe(panel, { attributes: true, attributeFilter: ["data-collapsed", "data-expanded", "data-sheet", "data-side", "data-sheet-resizing"] });
    // Un-collapsing only changes a transform: the attribute change measures the panel still off-screen.
    panel.addEventListener("transitionend", update);
    return () => {
      panel.removeEventListener("transitionend", update);
      observer.disconnect();
      mutations.disconnect();
    };
  }, [ref, measureInset]);

  return inset;
}

/**
 * Part of the canvas a `DetailPanel` currently covers, in px, for the panel's mode (side, sheet,
 * expanded, collapsed). Only the covered edge is set; a collapsed or unmounted panel covers nothing.
 * Hosts that change the panel's placement through CSS must set `--detail-panel-obscured-edge`
 * to `left`, `right` or `bottom` in the same rules. When unset, the sheet/side props choose the edge.
 * Pass the ref forwarded to `DetailPanel`; the panel must already be mounted when the host mounts
 * (keep it rendered and use `collapsed`, rather than conditionally mounting it).
 */
export function useObscuredInset(ref: RefObject<HTMLElement | null>): ObscuredInset {
  return useMeasuredInset(ref, measure);
}

/**
 * The part of the canvas the `DetailPanel` covers once it is open, also while it is collapsed. Use it to
 * center content in the space the open panel leaves visible, before the panel has opened. Same ref and
 * mounting rules as `useObscuredInset`.
 */
export function useOpenPanelInset(ref: RefObject<HTMLElement | null>): ObscuredInset {
  return useMeasuredInset(ref, measureOpenPanelInset);
}
