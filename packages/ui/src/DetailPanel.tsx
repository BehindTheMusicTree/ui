"use client";

import {
  ComponentPropsWithoutRef,
  createContext,
  CSSProperties,
  forwardRef,
  HTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent,
  ReactNode,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Maximize2, Minimize2, X } from "lucide-react";
import { cn } from "./class-name";
import { IconButton } from "./IconButton";
import { ActionCircleButton } from "./ActionCircleButton";
import { PanelEdgeTab, PanelEdgeTabProps } from "./PanelEdgeTab";
import { useSheetLayout } from "./useSheetLayout";
import { isSheetViewport } from "./useSheetViewport";
import { visibleSheetHeight } from "./sheet-geometry";

// A measured drag follows the finger from this distance; shorter movements stay taps.
const SHEET_DRAG_INTENT_PX = 6;
// Without measured rests, a drag this long steps one rest.
const SHEET_DRAG_STEP_PX = 32;
// A press that wanders less than this is a tap: the sheet springs back and the click still toggles.
const SHEET_TAP_SLOP_PX = 12;
// Longer than the settle transition, so a settle that reports no transitionend still reaches its rest.
const SHEET_SETTLE_FALLBACK_MS = 300;
// Controls keep their taps as clicks, so a drag starting on one must not resize the sheet.
const SHEET_DRAG_IGNORE_SELECTOR = "a[href],button,input,select,textarea,label,summary,[contenteditable]:not([contenteditable='false']),[role='button'],[role='link'],[role='checkbox'],[role='switch'],[role='tab'],[role='menuitem'],[role='slider']";
// Visible space between header circles, and between Close and the panel's edge. At least 12px, or the 44px targets overlap.
const HEADER_ACTION_GAP = "15px";
// The neutral active color is near white, which hides the light glyphs of a tinted header.
const ACCENT_ICON_BUTTON_CLASS = "hover:bg-[var(--action-button-surface-active)] focus-visible:bg-[var(--action-button-surface-active)]";
// A cover-overlaid header is untinted from `md` outside a sheet-viewport host, so it keeps the neutral color there.
const OVERLAY_ACCENT_ICON_BUTTON_CLASS = "max-md:hover:bg-[var(--action-button-surface-active)] max-md:focus-visible:bg-[var(--action-button-surface-active)] [[data-sheet-viewport]_&]:hover:bg-[var(--action-button-surface-active)] [[data-sheet-viewport]_&]:focus-visible:bg-[var(--action-button-surface-active)]";
// Owns the panel's horizontal margin and the vertical rhythm between sections; see the DetailPanel doc.
const BODY_FLOW = "flex flex-col gap-panel-gap px-panel-x pt-2 pb-4 [&>*]:shrink-0";
const SCROLL_AREA = "[scrollbar-color:var(--color-text-muted)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-0 [&::-webkit-scrollbar-thumb]:bg-[var(--color-text-muted)]";

/** Whether an Escape press belongs to something else: a field being edited, a modal, or another handler. */
export function isEscapeOwnedElsewhere(event: KeyboardEvent): boolean {
  if (event.defaultPrevented) return true;
  const target = event.target;
  if (target instanceof Element && target.closest("input, textarea, select, [contenteditable]:not([contenteditable=false])")) {
    return true;
  }
  return document.querySelector('dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"]') !== null;
}

type SheetPosition = "title" | "peek" | "full";
type SheetHeights = Record<SheetPosition, number>;
// Away from "rest", the shell keeps the canvas height and moves by transform, so frames repaint nothing.
type SheetMotion = "rest" | "drag" | "settle";
type SheetDrag = {
  pointerId: number;
  startX: number;
  startY: number;
  startHeight: number;
  dragged: boolean;
  // Farthest distance the pointer reached from its press; a tap stays within SHEET_TAP_SLOP_PX.
  travel: number;
  heights: SheetHeights | null;
};
const SHEET_POSITIONS = ["title", "peek", "full"] as const;

/** The rest nearest the released height; on a tie the sheet settles at peek, where it opened. */
export function nearestSheetPosition(height: number, heights: SheetHeights): SheetPosition {
  let nearest: SheetPosition = "peek";
  for (const position of ["title", "full"] as const) {
    if (Math.abs(height - heights[position]) < Math.abs(height - heights[nearest])) nearest = position;
  }
  return nearest;
}

/** The rest one step from `position` (1 rises, -1 drops), held at the ends. */
function stepSheetPosition(position: SheetPosition, direction: 1 | -1): SheetPosition {
  const index = SHEET_POSITIONS.indexOf(position) + direction;
  return SHEET_POSITIONS[Math.min(Math.max(index, 0), SHEET_POSITIONS.length - 1)];
}

/** Height under the finger, held between the title-only and full rests. */
function sheetHeightAt(startHeight: number, startY: number, clientY: number, heights: SheetHeights): number {
  return Math.min(heights.full, Math.max(heights.title, startHeight + startY - clientY));
}

const DetailPanelSearchContext = createContext(false);
const DetailPanelSheetLayoutContext = createContext(false);

/**
 * Whether the enclosing DetailPanel is laid out as a bottom sheet: below `md` or inside a `data-sheet-viewport` host.
 * `false` outside a panel, in a `sheet={false}` panel and during server rendering.
 */
export function useDetailPanelSheetLayout(): boolean {
  return useContext(DetailPanelSheetLayoutContext);
}

/**
 * Opt-in host layout for a panel whose search field floats above it. Mark the search row with `data-panel-search`:
 * while a mobile sheet is full, the layout hides that row (`visibility: hidden`), so it cannot be clicked or focused.
 * Its single div forwards props and ref; the panel reads the layout from context and keeps no extra DOM.
 */
export const DetailPanelSearchLayout = forwardRef<HTMLDivElement, ComponentPropsWithoutRef<"div">>(function DetailPanelSearchLayout(
  { className, ...rest },
  ref,
) {
  return (
    <DetailPanelSearchContext.Provider value>
      <div
        ref={ref}
        className={cn("max-md:[&:has([data-sheet-full=true])_[data-panel-search]]:invisible [[data-sheet-viewport]_&]:[&:has([data-sheet-full=true])_[data-panel-search]]:invisible [&[data-sheet-viewport]:has([data-sheet-full=true])_[data-panel-search]]:invisible", className)}
        {...rest}
      />
    </DetailPanelSearchContext.Provider>
  );
});

export interface DetailPanelProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  title: ReactNode;
  onClose: () => void;
  side?: "left" | "right";
  /** Slides the panel out of view and makes it inert. */
  collapsed?: boolean;
  /**
   * Extra header controls, rendered between the title and the close button. Below `md` or inside a
   * `data-sheet-viewport` host, a `sheet` panel groups them and Close as circles colored from `headerAccent`, so pass `ActionCircleButton`s there. The group keeps a 44px target per
   * control and aligns the visible 32px circles, not their targets. Do not add an expand button: see `onExpandedChange`.
   */
  headerActions?: ReactNode;
  /** Header controls rendered before the title (e.g. a "previous" button). */
  headerStart?: ReactNode;
  /** Header colors, for content that tints the header (e.g. a genre's fill). */
  headerAccent?: { background: string; color: string };
  /**
   * A floating search field over the panel shows the title from `md`; below it the header shows the title and a
   * Close button. From `md` the title stays for assistive tech only, the close button goes, and the header clears
   * the field. Inside a `data-sheet-viewport` host the header keeps its below-`md` title, Close button and
   * placement at every width. Escape still closes the panel.
   */
  titleInSearch?: boolean;
  /**
   * Full-width cover above the body. With titleInSearch, from `md` (outside a host) it starts behind the floating
   * search field and the header overlays it; below `md`, and inside a host at every width, the header sits above the
   * cover, so the title is not drawn over the image.
   */
  cover?: ReactNode;
  /**
   * Grows the panel across the canvas up to the opposite column; `aside` becomes a second column. Ignored by a `sheet`
   * panel below `md` or inside a `data-sheet-viewport` host, which asks the host to reset it.
   */
  expanded?: boolean;
  /**
   * Makes the panel expandable outside the sheet layout. Without an `edgeTab`, the header shows an "Extend panel" /
   * "Shrink panel" control before Close. Called by that control, by the "Shrink panel" edge tab, by Escape, and with
   * `false` when a `sheet` panel enters the sheet layout while `expanded`.
   */
  onExpandedChange?: (expanded: boolean) => void;
  /** Second column shown only while `expanded`; hosts render it inside `children` otherwise. */
  aside?: ReactNode;
  /**
   * Tab attached to the panel's inner edge; it moves with the panel when collapsed. With `onExpandedChange`, offer
   * "Extend panel" here: the panel replaces the tab with "Shrink panel" while expanded.
   */
  edgeTab?: Omit<PanelEdgeTabProps, "side" | "className">;
  /**
   * Below `md`, or inside a `data-sheet-viewport` host, the panel becomes a bottom sheet with a drag handle. It rests
   * at title-only, peek or full height; a drag settles at the nearest rest and never closes the panel. The handle is
   * the only way to resize a sheet: it ignores `expanded`.
   */
  sheet?: boolean;
  /** Escape leaves expanded mode first, then closes. */
  closeOnEscape?: boolean;
  children: ReactNode;
  className?: string;
  /**
   * A bottom sheet's header has no vertical padding (`max-md:py-0`) when `compactSheetHeader` applies. Inside a
   * `data-sheet-viewport` host it is `[[data-sheet-viewport]_&]:py-0` at every width, so a `max-md:py-*` class here does not override it; use `[[data-sheet-viewport]_&]:py-*` instead. A full sheet with `titleInSearch` outside a
   * search layout gets `pt-search-clear` instead of compact padding.
   */
  headerClassName?: string;
  bodyClassName?: string;
}

/**
 * Floating card pinned to one side of its (relatively positioned) canvas, sized by the brand layout tokens.
 * The body (and each column in aside mode) sets the horizontal margin and the vertical gap between its direct
 * children, which are the sections. Sections carry no outer padding of their own; wrap anything that must touch
 * the panel edges (dividers, action bands) in `PanelBleed`, and a wrapper that must keep the rhythm in `PanelStack`.
 * The forwarded ref targets the positioned wrapper (panel plus edge tab), the box `useObscuredInset` measures.
 */
export const DetailPanel = forwardRef<HTMLDivElement, DetailPanelProps>(function DetailPanel(
  {
    title,
    onClose,
    side = "left",
    collapsed = false,
    headerActions,
    headerStart,
    headerAccent,
    titleInSearch = false,
    cover,
    expanded: expandedProp = false,
    onExpandedChange,
    aside,
    edgeTab,
    sheet = true,
    closeOnEscape = true,
    children,
    className,
    headerClassName,
    bodyClassName,
    id,
    ...rest
  },
  ref,
) {
  const generatedId = useId();
  const panelId = id ?? `detail-panel-${generatedId}`;
  const titleId = `${panelId}-title`;
  const panelRef = useRef<HTMLElement>(null);
  const inSheetLayout = useSheetLayout(panelRef);
  const sheetLayout = sheet && inSheetLayout;
  // A sheet has one full-height state, reached by its handle; `expanded` only exists outside the sheet layout.
  const expanded = expandedProp && !sheetLayout;
  const isSheet = sheet && !expanded;
  const groupsActions = sheetLayout;
  const headerExpands = onExpandedChange != null && !sheetLayout && !edgeTab;
  const isLeft = side === "left";

  // Hosts lay out their content from their own `expanded`, so they have to hear that the sheet ended it.
  useEffect(() => {
    if (sheetLayout && expandedProp) onExpandedChange?.(false);
  }, [sheetLayout, expandedProp, onExpandedChange]);

  // `inert` is a boolean attribute in React 19 but an unknown string one in 18 (the peer range covers both).
  useEffect(() => {
    panelRef.current?.toggleAttribute("inert", collapsed);
  }, [collapsed]);

  // Peek covers --layout-sheet-peek of the canvas; full rises to the panel's usual top.
  const [sheetPosition, setSheetPosition] = useState<SheetPosition>("peek");
  // A closed sheet reopens at peek.
  if (collapsed && sheetPosition !== "peek") setSheetPosition("peek");
  const sheetFull = sheetPosition === "full";
  const inSearchLayout = useContext(DetailPanelSearchContext);
  const fullSheet = isSheet && sheetFull && !collapsed;
  const restsAtTitle = isSheet && sheetPosition === "title" && !collapsed;
  // Inside the search layout a full sheet covers the search row, so it needs no search clearance below md.
  const compactSheetHeader = isSheet && (inSearchLayout && fullSheet || !titleInSearch || !sheetFull);
  const [sheetMotion, setSheetMotion] = useState<SheetMotion>("rest");
  const sheetFrameRef = useRef<number | null>(null);
  // The visible height the sheet was last asked to show while lifted.
  const sheetHeightRef = useRef(0);
  const cancelSheetFrame = () => {
    if (sheetFrameRef.current != null) cancelAnimationFrame(sheetFrameRef.current);
    sheetFrameRef.current = null;
  };
  // The percentage is the shell's own height, the canvas's, so the visible height holds if the canvas resizes.
  const placeSheet = () => {
    sheetFrameRef.current = null;
    const shell = panelRef.current?.parentElement;
    if (shell?.hasAttribute("data-sheet-resizing")) shell.style.transform = `translateY(calc(100% - ${sheetHeightRef.current}px))`;
  };
  const followSheetDrag = (height: number) => {
    sheetHeightRef.current = height;
    if (sheetFrameRef.current == null) sheetFrameRef.current = requestAnimationFrame(placeSheet);
  };
  // data-sheet-resizing tells useObscuredInset to hold the settled inset; it goes first, as the height change resizes the shell.
  const liftSheet = (height: number) => {
    const shell = panelRef.current?.parentElement;
    if (!shell) return;
    cancelSheetFrame();
    shell.setAttribute("data-sheet-resizing", "");
    shell.style.transition = "none";
    shell.style.willChange = "transform";
    shell.style.height = "100%";
    sheetHeightRef.current = height;
    placeSheet();
  };
  // Returns a lifted shell to its CSS rest without animating the change of geometry.
  const dropSheet = () => {
    cancelSheetFrame();
    const shell = panelRef.current?.parentElement;
    if (!shell?.hasAttribute("data-sheet-resizing")) return;
    shell.style.transition = "none";
    shell.style.height = "";
    shell.style.transform = "";
    shell.style.willChange = "";
    void shell.offsetHeight;
    shell.style.transition = "";
    shell.removeAttribute("data-sheet-resizing");
  };
  // Ends a drag without a release: the sheet settles back on its current rest.
  const abortSheetDrag = () => {
    sheetDragRef.current = null;
    setSheetMotion((motion) => (motion === "drag" ? "settle" : motion));
  };
  const grabberRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const peekProbeRef = useRef<HTMLDivElement>(null);
  // The grabber and the sheet header share one drag: a vertical gesture resizes the sheet, a tap leaves it alone.
  const sheetDragRef = useRef<SheetDrag | null>(null);
  // The sheet heights come from CSS, so the rests are measured on the rendered panel.
  const measureSheetHeights = (): SheetHeights | null => {
    const shell = panelRef.current?.parentElement;
    const canvas = shell?.offsetParent;
    const grabber = grabberRef.current;
    const header = headerRef.current;
    const probe = peekProbeRef.current;
    if (!shell || !(canvas instanceof HTMLElement) || !grabber || !header || !probe) return null;
    return {
      // The header's negative margin overlaps the grabber by a pixel.
      title:
        grabber.offsetHeight +
        header.offsetHeight +
        (parseFloat(getComputedStyle(header).marginTop) || 0) +
        (parseFloat(getComputedStyle(shell).paddingBottom) || 0),
      peek: probe.getBoundingClientRect().height,
      full: canvas.clientHeight,
    };
  };
  // Runs after the commit, so the rests are measured and the shell dropped on the markup of the new position.
  useLayoutEffect(() => {
    if (sheetMotion === "rest") {
      dropSheet();
      return;
    }
    if (sheetMotion !== "settle") return;
    const shell = panelRef.current?.parentElement;
    const rest = () => setSheetMotion((motion) => (motion === "settle" ? "rest" : motion));
    // A key can drop the sheet before the drag that lifted it renders: there is then nothing to settle.
    const lifted = shell?.hasAttribute("data-sheet-resizing");
    const heights = measureSheetHeights();
    cancelSheetFrame();
    placeSheet();
    if (!shell || !lifted || !heights || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      rest();
      return;
    }
    const target = heights[sheetPosition];
    if (Math.abs(target - sheetHeightRef.current) < 0.5) {
      rest();
      return;
    }
    const onTransitionEnd = (event: TransitionEvent) => {
      if (event.target === shell && event.propertyName === "transform") rest();
    };
    shell.addEventListener("transitionend", onTransitionEnd);
    const timer = window.setTimeout(rest, SHEET_SETTLE_FALLBACK_MS);
    shell.style.transition = "transform 200ms ease-out";
    sheetHeightRef.current = target;
    placeSheet();
    return () => {
      window.clearTimeout(timer);
      shell.removeEventListener("transitionend", onTransitionEnd);
    };
  }, [sheetMotion, sheetPosition]);
  // A layout change can unmount the grabber and its pointer end, or give the shell another geometry: no drag survives it.
  useLayoutEffect(() => {
    sheetDragRef.current = null;
    dropSheet();
    setSheetMotion("rest");
  }, [isSheet, inSheetLayout, collapsed]);
  useEffect(() => cancelSheetFrame, []);
  const trackSheetTravel = (drag: SheetDrag, event: PointerEvent<HTMLElement>) => {
    drag.travel = Math.max(drag.travel, Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY));
  };
  // Body presses skip capture until a drag is recognised, so taps on its controls still reach their click.
  const startSheetDrag = (event: PointerEvent<HTMLElement>, capture = true) => {
    // Any press drops an origin left by an earlier one, so its pointerup cannot resize the sheet.
    sheetDragRef.current = null;
    // A secondary finger or a right click starts no drag, and cancels one in progress.
    if (!event.isPrimary || event.button !== 0) {
      abortSheetDrag();
      return;
    }
    if (capture) event.currentTarget.setPointerCapture?.(event.pointerId);
    sheetDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startHeight: panelRef.current?.parentElement?.getBoundingClientRect().height ?? 0,
      dragged: false,
      travel: 0,
      heights: measureSheetHeights(),
    };
  };
  const onSheetDragMove = (event: PointerEvent<HTMLElement>) => {
    const drag = sheetDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !drag.heights) return;
    trackSheetTravel(drag, event);
    const dy = event.clientY - drag.startY;
    if (!drag.dragged) {
      if (Math.abs(dy) < SHEET_DRAG_INTENT_PX || Math.abs(dy) <= Math.abs(event.clientX - drag.startX)) return;
      drag.dragged = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      // Read again now: the press may have caught the sheet while it was still settling.
      const shell = panelRef.current?.parentElement;
      const canvas = shell?.offsetParent;
      if (shell && canvas instanceof HTMLElement) drag.startHeight = visibleSheetHeight(shell, canvas);
      liftSheet(drag.startHeight);
      setSheetMotion("drag");
    }
    followSheetDrag(sheetHeightAt(drag.startHeight, drag.startY, event.clientY, drag.heights));
  };
  const endSheetDrag = (event: PointerEvent<HTMLElement>) => {
    const drag = sheetDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    trackSheetTravel(drag, event);
    if (drag.heights && drag.dragged) {
      const height = sheetHeightAt(drag.startHeight, drag.startY, event.clientY, drag.heights);
      cancelSheetFrame();
      sheetHeightRef.current = height;
      placeSheet();
      setSheetPosition(nearestSheetPosition(height, drag.heights));
      setSheetMotion("settle");
      return;
    }
    if (drag.heights) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    // A mostly horizontal gesture is not a resize.
    if (Math.abs(dy) < SHEET_DRAG_STEP_PX || Math.abs(dy) <= Math.abs(dx)) return;
    // Without measured rests (no layout, e.g. jsdom) a drag moves one rest in its direction; it never closes the sheet.
    setSheetPosition((position) => stepSheetPosition(position, dy < 0 ? 1 : -1));
  };
  const onGrabberClick = () => {
    const dragged = (sheetDragRef.current?.travel ?? 0) > SHEET_TAP_SLOP_PX;
    sheetDragRef.current = null;
    if (!dragged) setSheetPosition((position) => (position === "peek" ? "full" : "peek"));
  };
  // Keyboard equivalents of the drag: arrows step between rests, Home rises to full, End drops to title.
  const onGrabberKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    abortSheetDrag();
    let next: SheetPosition | null = null;
    if (event.key === "ArrowUp") next = stepSheetPosition(sheetPosition, 1);
    else if (event.key === "ArrowDown") next = stepSheetPosition(sheetPosition, -1);
    else if (event.key === "Home") next = "full";
    else if (event.key === "End") next = "title";
    if (!next) return;
    event.preventDefault();
    setSheetPosition(next);
  };
  // A finished header drag must not leave its origin for a later pointerup, such as one from a press in the body.
  const onHeaderPointerUp = (event: PointerEvent<HTMLElement>) => {
    endSheetDrag(event);
    if (sheetDragRef.current?.pointerId === event.pointerId) sheetDragRef.current = null;
  };
  const onBodyPointerUp = (event: PointerEvent<HTMLElement>) => {
    endSheetDrag(event);
    if (sheetDragRef.current?.pointerId === event.pointerId) sheetDragRef.current = null;
  };
  // Only where the panel is a sheet: elsewhere the header is not a drag handle, so a drag must not resize the panel.
  const onHeaderPointerDown = (event: PointerEvent<HTMLElement>) => {
    const control = event.target instanceof Element ? event.target.closest(SHEET_DRAG_IGNORE_SELECTOR) : null;
    const dragsSheet = isSheetViewport(event.currentTarget) && !(control && event.currentTarget.contains(control));
    if (dragsSheet) startSheetDrag(event);
    else abortSheetDrag();
  };

  // At peek the body is not scrollable: a vertical drag on it moves the sheet, and full height scrolls it instead.
  const bodyDragsSheet = isSheet && sheetPosition === "peek" && !collapsed;
  const bodyLock = bodyDragsSheet ? "max-md:overflow-hidden [[data-sheet-viewport]_&]:overflow-hidden" : undefined;
  const onBodyPointerDown = (event: PointerEvent<HTMLElement>) => {
    const inPanel = event.target instanceof Node && event.currentTarget.contains(event.target);
    // A mouse drag over body text must keep native selection, so only touch and pen move the sheet from the body.
    if (!bodyDragsSheet || !inPanel || event.pointerType === "mouse" || !isSheetViewport(event.currentTarget)) {
      abortSheetDrag();
      return;
    }
    startSheetDrag(event, false);
  };

  useEffect(() => {
    if (!closeOnEscape || collapsed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || isEscapeOwnedElsewhere(event)) return;
      if (expanded && onExpandedChange) onExpandedChange(false);
      else onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closeOnEscape, collapsed, expanded, onExpandedChange, onClose]);

  const accentStyle: CSSProperties | undefined = headerAccent
    ? { backgroundColor: headerAccent.background, color: headerAccent.color }
    : undefined;
  const accentActiveStyle = headerAccent
    ? ({ "--action-button-surface-active": `color-mix(in srgb, ${headerAccent.background} 66%, white)` } as CSSProperties)
    : undefined;
  const accentIconButtonStyle: CSSProperties | undefined = headerAccent && { ...accentActiveStyle, color: "inherit" };
  const hasAside = expanded && aside != null;
  // A boolean or empty cover (`cond && <img />`) renders nothing, so it is no cover.
  const hasCover = cover != null && typeof cover !== "boolean" && cover !== "";
  const overlayHeader = hasCover && titleInSearch;
  // The overlaid header only takes its accent from variables: it is in the flow below `md`, where the accent applies.
  const overlayAccentStyle = overlayHeader && headerAccent
    ? ({ "--panel-header-bg": headerAccent.background, "--panel-header-fg": headerAccent.color } as CSSProperties)
    : undefined;

  const accentIconButtonClass = headerAccent && (overlayHeader ? OVERLAY_ACCENT_ICON_BUTTON_CLASS : ACCENT_ICON_BUTTON_CLASS);
  const closeButton = groupsActions ? (
    <ActionCircleButton
      aria-label="Close"
      onClick={onClose}
      className={cn(titleInSearch && "md:[&:not([data-sheet-viewport]_*)]:hidden")}
      icon={<X aria-hidden="true" className="h-5 w-5" />}
    />
  ) : (
    <IconButton
      aria-label="Close"
      onClick={onClose}
      className={cn(
        titleInSearch && "md:[&:not([data-sheet-viewport]_*)]:hidden",
        accentIconButtonClass,
      )}
      style={accentIconButtonStyle}
    >
      <X aria-hidden="true" className="h-4 w-4" />
    </IconButton>
  );
  const ExpandIcon = expanded ? Minimize2 : Maximize2;
  const expandProps = headerExpands && {
    "aria-label": expanded ? "Shrink panel" : "Extend panel",
    onClick: () => onExpandedChange(!expanded),
  };
  const expandButton = expandProps && (
    <IconButton {...expandProps} className={cn(accentIconButtonClass)} style={accentIconButtonStyle}>
      <ExpandIcon aria-hidden="true" className="h-4 w-4" />
    </IconButton>
  );
  // An open panel never offers the same action twice; an expanded one only offers to shrink.
  const tab =
    (headerExpands || (sheetLayout && onExpandedChange)) && !collapsed
      ? undefined
      : expanded && !collapsed && onExpandedChange
        ? { edge: { label: "Shrink panel", onClick: () => onExpandedChange(false) }, center: null }
        : edgeTab;
  const actionGroupStyle = groupsActions
    ? ({
        ...(headerAccent && {
          "--action-button-surface": `color-mix(in srgb, ${headerAccent.background} 88%, white)`,
          ...accentActiveStyle,
          "--action-button-fg": headerAccent.color,
        }),
        "--action-button-disk": "2rem",
        gap: `calc(${HEADER_ACTION_GAP} - var(--layout-touch-target) + var(--action-button-disk))`,
        marginRight: `calc(${HEADER_ACTION_GAP} - (var(--layout-touch-target) - var(--action-button-disk)) / 2 - var(--layout-panel-pad-x))`,
      } as CSSProperties)
    : undefined;

  const body = hasAside ? (
    <div
      className={cn(
        hasCover ? "md:grid md:grid-cols-[var(--layout-panel-aside-w)_minmax(0,1fr)]" : "min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[var(--layout-panel-aside-w)_minmax(0,1fr)] md:overflow-hidden",
        SCROLL_AREA,
        bodyLock,
        bodyClassName,
      )}
    >
      <div className={cn(BODY_FLOW, "md:border-r md:border-[var(--color-border)]", !hasCover && "md:min-h-0 md:overflow-y-auto", SCROLL_AREA)}>{aside}</div>
      <div className={cn(BODY_FLOW, !hasCover && "md:min-h-0 md:overflow-y-auto", SCROLL_AREA)}>{children}</div>
    </div>
  ) : (
    <div className={cn(!hasCover && "min-h-0 flex-1 overflow-y-auto", BODY_FLOW, SCROLL_AREA, bodyLock, bodyClassName)}>{children}</div>
  );

  // The probe is a sibling of the panel, not a child: a percentage height resolves against the containing block, and the
  // panel's own height is the peek rest, so a probe inside the panel would measure a fraction of the current height.
  return (
    <DetailPanelSheetLayoutContext.Provider value={sheetLayout}>
      {isSheet && (
        <div ref={peekProbeRef} aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-[var(--layout-sheet-peek)] max-md:block [[data-sheet-viewport]_&]:block" />
      )}
      <div
        ref={ref}
        data-detail-panel=""
        data-side={side}
        data-collapsed={collapsed}
        data-expanded={expanded}
        data-sheet={isSheet}
        data-sheet-full={fullSheet}
        data-sheet-position={isSheet ? sheetPosition : undefined}
        className={cn(
          "absolute bottom-0 top-0 z-10 w-[var(--layout-detail-panel-w)] transition-transform duration-200 ease-out motion-reduce:transition-none",
          isLeft ? "left-0" : "right-[var(--layout-panel-edge)]",
          expanded && "z-20 w-auto",
          expanded && (isLeft ? "right-[var(--layout-center-right)]" : "left-[var(--layout-center-left)]"),
          isSheet &&
            "max-md:inset-x-0 max-md:bottom-0 max-md:top-auto max-md:w-auto max-md:pb-[env(safe-area-inset-bottom,0px)] [[data-sheet-viewport]_&]:inset-x-0 [[data-sheet-viewport]_&]:bottom-0 [[data-sheet-viewport]_&]:top-auto [[data-sheet-viewport]_&]:w-auto [[data-sheet-viewport]_&]:pb-[env(safe-area-inset-bottom,0px)]",
          isSheet && sheetMotion === "rest" && "max-md:transition-[height,transform] max-md:duration-200 max-md:ease-out motion-reduce:max-md:transition-none [[data-sheet-viewport]_&]:transition-[height,transform] [[data-sheet-viewport]_&]:duration-200 [[data-sheet-viewport]_&]:ease-out motion-reduce:[[data-sheet-viewport]_&]:transition-none",
          isSheet &&
            (restsAtTitle
              ? "max-md:h-auto [[data-sheet-viewport]_&]:h-auto"
              : sheetFull
                ? "max-md:h-full [[data-sheet-viewport]_&]:h-full"
                : "max-md:h-[var(--layout-sheet-peek)] [[data-sheet-viewport]_&]:h-[var(--layout-sheet-peek)]"),
                  collapsed &&
            (isLeft
              ? "-translate-x-full"
              : "translate-x-[calc(100%+var(--layout-panel-edge))]"),
          collapsed && isSheet && "max-md:translate-x-0 max-md:translate-y-full [[data-sheet-viewport]_&]:translate-x-0 [[data-sheet-viewport]_&]:translate-y-full",
        )}
      >
        <aside
          aria-labelledby={titleId}
          {...rest}
          ref={panelRef}
          id={panelId}
          className={cn(
            "relative flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-panel)] bg-[var(--color-surface)] text-body text-[var(--color-text)] shadow-[0_1px_2px_rgba(60,64,67,0.3),0_2px_6px_2px_rgba(60,64,67,0.15)]",
            // Hides only the panel body once the slide-out ends, so the edge tab stays reachable to reopen it.
            "transition-[visibility] duration-200 motion-reduce:transition-none",
            collapsed && "invisible delay-200",
            isLeft && (isSheet ? "md:[&:not([data-sheet-viewport]_*)]:rounded-l-none" : "rounded-l-none"),
            isSheet && "max-md:rounded-b-none [[data-sheet-viewport]_&]:rounded-b-none",
            className,
          )}
        >
          {/* Shares the header's accent so a mobile sheet with a header band reads as one surface. */}
          {isSheet && (
            <button
              ref={grabberRef}
              type="button"
              aria-label="Resize panel"
              aria-expanded={sheetFull}
              onPointerDown={startSheetDrag}
              onPointerMove={onSheetDragMove}
              onPointerUp={endSheetDrag}
              onPointerCancel={abortSheetDrag}
              onKeyDown={onGrabberKeyDown}
              onClick={onGrabberClick}
              style={overlayHeader ? overlayAccentStyle : accentStyle}
              // Ends where the rounded corner does; the pseudo-element keeps a 24px target without adding height.
              className={cn("relative hidden h-6 w-full shrink-0 cursor-grab touch-none items-center justify-center text-[var(--color-text-muted)] before:h-1 before:w-9 before:rounded-full before:bg-current before:opacity-40 before:content-[''] after:absolute after:inset-x-0 after:top-0 after:h-6 after:content-[''] max-md:h-[var(--radius-panel)] max-md:flex [[data-sheet-viewport]_&]:h-[var(--radius-panel)] [[data-sheet-viewport]_&]:flex", overlayHeader && "max-md:bg-[var(--panel-header-bg)] max-md:text-[var(--panel-header-fg)] [[data-sheet-viewport]_&]:bg-[var(--panel-header-bg)] [[data-sheet-viewport]_&]:text-[var(--panel-header-fg)]")}
            />
          )}
          <header
            ref={headerRef}
            onPointerDown={isSheet ? onHeaderPointerDown : undefined}
            onPointerMove={isSheet ? onSheetDragMove : undefined}
            onPointerUp={isSheet ? onHeaderPointerUp : undefined}
            onPointerCancel={isSheet ? abortSheetDrag : undefined}
            style={overlayHeader ? overlayAccentStyle : accentStyle}
            className={cn(
              "flex shrink-0 items-center gap-2 px-panel-x pb-2 pt-4",
              // A cover-backed header sits on the image, so no rule is drawn under it at any width.
              !hasCover && "border-b border-[var(--color-border)]",
              compactSheetHeader && "max-md:items-start max-md:py-0 [[data-sheet-viewport]_&]:items-start [[data-sheet-viewport]_&]:py-0",
              // Keeps the controls above the part of the grabber's target that overlaps the header.
              isSheet && "max-md:[&>:not(h2)]:relative [[data-sheet-viewport]_&]:[&>:not(h2)]:relative",
              // Overlaps the grabber by a pixel: two same-colored boxes meeting at a fractional offset can leave a light seam.
              isSheet && "max-md:-mt-px [[data-sheet-viewport]_&]:-mt-px",
              // Stops the browser from taking the vertical gesture for a scroll, which would cancel the drag.
              isSheet && "max-md:touch-none [[data-sheet-viewport]_&]:touch-none",
              titleInSearch && "md:justify-end",
              // A peeking mobile sheet sits below the search field, so only taller panels need to clear it.
              titleInSearch && (compactSheetHeader ? "md:pt-search-clear" : "pt-search-clear"),
              overlayHeader && "md:[&:not([data-sheet-viewport]_*)]:pointer-events-none md:[&:not([data-sheet-viewport]_*)]:absolute md:[&:not([data-sheet-viewport]_*)]:inset-x-0 md:[&:not([data-sheet-viewport]_*)]:top-0 md:[&:not([data-sheet-viewport]_*)]:z-20 md:[&:not([data-sheet-viewport]_*)]:[&>*]:pointer-events-auto",
              overlayHeader && "max-md:bg-[var(--panel-header-bg)] max-md:text-[var(--panel-header-fg)] [[data-sheet-viewport]_&]:bg-[var(--panel-header-bg)] [[data-sheet-viewport]_&]:text-[var(--panel-header-fg)]",
              headerClassName,
            )}
          >
            {headerStart}
            <h2 id={titleId} className={cn("min-w-0 flex-1 break-words text-title", titleInSearch && "md:[&:not([data-sheet-viewport]_*)]:sr-only")}>
              {title}
            </h2>
            {groupsActions ? (
              <div
                className={cn(
                  "flex shrink-0 items-center",
                  // The circle is centred in its 44px target, so the target aligns it to the top.
                  compactSheetHeader && "max-md:[&>button]:items-start [[data-sheet-viewport]_&]:[&>button]:items-start",
                )}
                data-action-circle-group=""
                style={actionGroupStyle}
              >
                {headerActions}
                {closeButton}
              </div>
            ) : (
              <>
                {headerActions}
                {expandButton}
                {closeButton}
              </>
            )}
          </header>
          <div
            data-panel-content=""
            className={cn("flex min-h-0 flex-1 flex-col", restsAtTitle && sheetMotion === "rest" && "max-md:hidden [[data-sheet-viewport]_&]:hidden", bodyDragsSheet && "max-md:touch-none [[data-sheet-viewport]_&]:touch-none")}
            onPointerDown={onBodyPointerDown}
            onPointerMove={onSheetDragMove}
            onPointerUp={onBodyPointerUp}
            onPointerCancel={abortSheetDrag}
          >
            {hasCover ? (
              <div className={cn("min-h-0 flex-1 overflow-y-auto", SCROLL_AREA, bodyLock)} data-panel-cover-scroll="">
                <div className="w-full shrink-0" data-panel-cover="">{cover}</div>
                {body}
              </div>
            ) : body}
          </div>
        </aside>
        {tab && (
          <div
            className={cn(
              "absolute top-1/2 -translate-y-1/2",
              isLeft ? "left-full" : "right-full",
              isSheet && "max-md:hidden [[data-sheet-viewport]_&]:hidden",
            )}
          >
            <PanelEdgeTab side={side} controls={panelId} {...tab} />
          </div>
        )}
      </div>
    </DetailPanelSheetLayoutContext.Provider>
  );
});
