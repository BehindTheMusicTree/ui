import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ActionCircleButton } from "./ActionCircleButton";
import { DetailPanel, DetailPanelSearchLayout, nearestSheetPosition, useDetailPanelSheetLayout } from "./DetailPanel";
import { PanelBleed } from "./PanelBleed";
import { PanelStack } from "./PanelStack";

function setup(props: Partial<React.ComponentProps<typeof DetailPanel>> = {}) {
  const onClose = vi.fn();
  render(
    <DetailPanel title="Rock" onClose={onClose} {...props}>
      <p>body</p>
    </DetailPanel>,
  );
  return { onClose };
}

// jsdom has no layout: a 320px peek over a 760px canvas, a 24px grabber and a 48px header (title rest 72px).
// Without it the sheet cannot measure its rests and falls back to one step per drag.
function mockSheetLayout() {
  const canvas = document.createElement("div");
  Object.defineProperty(canvas, "clientHeight", { value: 760 });
  Object.defineProperty(HTMLElement.prototype, "offsetParent", { configurable: true, get: () => canvas });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
    return this.tagName === "BUTTON" ? 24 : this.tagName === "HEADER" ? 48 : 0;
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const isShell = this.hasAttribute("data-detail-panel");
    const height = isShell || this.getAttribute("aria-hidden") === "true" ? 320 : 0;
    // The shell sits at the bottom of the canvas.
    const top = isShell ? 760 - height : 0;
    return { x: 0, y: top, width: 0, height, top, left: 0, right: 0, bottom: top + height, toJSON: () => ({}) } as DOMRect;
  });
}

describe("DetailPanel", () => {
  it("labels the panel with its title", () => {
    setup();
    expect(screen.getByRole("complementary", { name: "Rock" })).toBeInTheDocument();
  });

  it("closes through the close button", () => {
    const { onClose } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  describe("titleInSearch", () => {
    it("hides the close button from md, where the search field is the close action", () => {
      const { onClose } = setup({ titleInSearch: true });
      const close = screen.getByRole("button", { name: "Close" });
      expect(close).toHaveClass("md:[&:not([data-sheet-viewport]_*)]:hidden");
      fireEvent.click(close);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("shows the title from md only through the search field, and keeps it for assistive tech below", () => {
      setup({ titleInSearch: true });
      const heading = screen.getByRole("heading", { name: "Rock" });
      expect(heading).toHaveClass("md:[&:not([data-sheet-viewport]_*)]:sr-only");
      expect(heading).not.toHaveClass("sr-only");
      expect(screen.getByRole("complementary", { name: "Rock" })).toBeInTheDocument();
    });

    it("still closes on Escape", () => {
      const { onClose } = setup({ titleInSearch: true });
      fireEvent.keyDown(document, { key: "Escape" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("settles at title on a downward drag from peek instead of closing", () => {
      const { onClose } = setup({ titleInSearch: true });
      const grabber = screen.getByRole("button", { name: "Resize panel" });
      fireEvent.pointerDown(grabber, { clientY: 200, isPrimary: true });
      fireEvent.pointerUp(grabber, { clientY: 300, isPrimary: true });
      expect(onClose).not.toHaveBeenCalled();
      expect(document.querySelector("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "title");
    });
  });

  describe("search covered by a full sheet", () => {
    const panel = (props: Partial<React.ComponentProps<typeof DetailPanel>> = {}) => (
      <DetailPanel title="Rock" onClose={vi.fn()} titleInSearch {...props}>
        <p>body</p>
      </DetailPanel>
    );
    // `wrapped` renders the panel inside the opt-in layout, as Map and Tree hosts do.
    const tree = (wrapped: boolean, props: Partial<React.ComponentProps<typeof DetailPanel>> = {}) =>
      wrapped ? <DetailPanelSearchLayout><div data-panel-search="" />{panel(props)}</DetailPanelSearchLayout> : panel(props);
    const rise = () => {
      const grabber = screen.getByRole("button", { name: "Resize panel" });
      fireEvent.pointerDown(grabber, { clientY: 300, isPrimary: true });
      fireEvent.pointerUp(grabber, { clientY: 200, isPrimary: true });
    };
    const root = () => document.querySelector("[data-detail-panel]") as HTMLElement;
    const header = () => screen.getByRole("heading", { name: "Rock" }).closest("header") as HTMLElement;

    it("forwards its ref and props to its single div", () => {
      const ref = createRef<HTMLDivElement>();
      render(<DetailPanelSearchLayout ref={ref} className="layout-test" data-testid="layout">{panel()}</DetailPanelSearchLayout>);
      expect(ref.current).toBe(screen.getByTestId("layout"));
      expect(screen.getByTestId("layout")).toHaveClass("layout-test");
      expect(screen.getByTestId("layout")).toContainElement(root());
    });

    it("exposes the full state on the panel root only after the sheet rises", () => {
      render(tree(true));
      expect(root()).toHaveAttribute("data-sheet-full", "false");
      rise();
      expect(root()).toHaveAttribute("data-sheet-full", "true");
    });

    it("drops the search clearance below md on a full sheet inside the layout", () => {
      render(tree(true));
      rise();
      expect(header()).toHaveClass("max-md:py-0");
      expect(header()).toHaveClass("md:pt-search-clear");
      expect(header()).not.toHaveClass("pt-search-clear");
    });

    it("keeps the peek header spacing inside the layout", () => {
      render(tree(true));
      expect(header()).toHaveClass("max-md:py-0");
      expect(header()).toHaveClass("md:pt-search-clear");
      expect(header()).not.toHaveClass("pt-search-clear");
    });

    it("keeps the full clearance for a standalone full sheet", () => {
      render(tree(false));
      rise();
      expect(header()).not.toHaveClass("max-md:py-0");
      expect(header()).toHaveClass("pt-search-clear");
    });

    it("restores the search clearance once the sheet is collapsed", () => {
      const { rerender } = render(tree(true));
      rise();
      rerender(tree(true, { collapsed: true }));
      expect(root()).toHaveAttribute("data-sheet-full", "false");
    });

    it("keeps the clearance for a non-sheet panel inside the layout", () => {
      render(tree(true, { sheet: false }));
      expect(root()).toHaveAttribute("data-sheet-full", "false");
      expect(header()).not.toHaveClass("max-md:py-0");
      expect(header()).toHaveClass("pt-search-clear");
    });

    it("keeps the cover header overlay and drops mobile clearance when covered", () => {
      render(tree(true, { cover: <img src="/cover.jpg" alt="Rock cover" /> }));
      rise();
      expect(header()).toHaveClass("md:[&:not([data-sheet-viewport]_*)]:absolute");
      expect(header()).toHaveClass("md:pt-search-clear");
      expect(header()).not.toHaveClass("pt-search-clear");
    });
  });

  describe("cover", () => {
    it("puts the cover and body in the same scroller behind the floating search", () => {
      setup({ titleInSearch: true, cover: <img src="/cover.jpg" alt="Rock cover" /> });
      const cover = screen.getByRole("img", { name: "Rock cover" });
      const scroller = cover.closest("[data-panel-cover-scroll]");
      expect(scroller).toContainElement(screen.getByText("body"));
      expect(screen.getByRole("banner")).toHaveClass("md:[&:not([data-sheet-viewport]_*)]:absolute");
      expect(screen.getByRole("banner")).not.toHaveClass("absolute");
      expect(screen.getByRole("heading", { name: "Rock" })).toHaveClass("md:[&:not([data-sheet-viewport]_*)]:sr-only");
    });

    it("draws no hairline under the header floating over the cover at any width", () => {
      setup({ titleInSearch: true, cover: <img src="/cover.jpg" alt="Rock cover" /> });
      expect(screen.getByRole("banner")).not.toHaveClass("border-b");
    });

    it.each([false, ""])("treats the empty cover %j as no cover, floating or not", (cover) => {
      setup({ titleInSearch: true, cover });
      const banner = screen.getByRole("banner");
      expect(banner).toHaveClass("border-b", "border-[var(--color-border)]");
      expect(banner).not.toHaveClass("md:[&:not([data-sheet-viewport]_*)]:absolute");
      expect(document.querySelector("[data-panel-cover-scroll]")).toBeNull();
    });

    it("draws no hairline under a cover header that is not floating", () => {
      setup({ cover: <img src="/cover.jpg" alt="Rock cover" /> });
      expect(screen.getByRole("banner")).not.toHaveClass("border-b");
    });

    it("draws no hairline under a cover header inside a sheet viewport", () => {
      render(
        <div data-sheet-viewport="">
          <DetailPanel title="Rock" onClose={vi.fn()} titleInSearch cover={<img src="/cover.jpg" alt="Rock cover" />}>
            <p>body</p>
          </DetailPanel>
        </div>,
      );
      expect(screen.getByRole("banner")).not.toHaveClass("border-b");
    });

    it("keeps the normal header when there is no floating search", () => {
      setup({ cover: <img src="/cover.jpg" alt="Rock cover" /> });
      expect(screen.getByRole("banner")).not.toHaveClass("absolute");
      expect(screen.getByRole("button", { name: "Close" })).not.toHaveClass("md:[&:not([data-sheet-viewport]_*)]:hidden");
    });

    it("passes the header accent as variables for the overlaid header below md", () => {
      setup({
        titleInSearch: true,
        cover: <img src="/cover.jpg" alt="Rock cover" />,
        headerAccent: { background: "rgb(255, 0, 0)", color: "rgb(255, 255, 255)" },
      });
      const banner = screen.getByRole("banner");
      expect(banner).toHaveStyle("--panel-header-bg: rgb(255, 0, 0); --panel-header-fg: rgb(255, 255, 255)");
      expect(banner).not.toHaveStyle({ backgroundColor: "rgb(255, 0, 0)" });
      expect(banner).toHaveClass("max-md:bg-[var(--panel-header-bg)]");
    });

    it("keeps both columns and expansion controls with a cover", () => {
      const onExpandedChange = vi.fn();
      setup({ titleInSearch: true, cover: <img src="/cover.jpg" alt="Rock cover" />, expanded: true, aside: <p>Family</p>, onExpandedChange });
      expect(screen.getByText("Family")).toBeInTheDocument();
      expect(screen.getByText("body")).toBeInTheDocument();
      fireEvent.keyDown(document, { key: "Escape" });
      expect(onExpandedChange).toHaveBeenCalledWith(false);
    });
  });

  it("makes the panel inert while collapsed", () => {
    setup({ collapsed: true });
    expect(screen.getByLabelText("Rock", { selector: "aside" })).toHaveAttribute("inert");
  });

  it("draws a hairline under the header", () => {
    setup();
    expect(screen.getByRole("banner")).toHaveClass("border-b", "border-[var(--color-border)]");
  });

  it("applies the header accent", () => {
    setup({ headerAccent: { background: "rgb(255, 0, 0)", color: "rgb(255, 255, 255)" } });
    expect(screen.getByRole("banner")).toHaveStyle({ backgroundColor: "rgb(255, 0, 0)", color: "rgb(255, 255, 255)" });
  });

  it("renders header start content before the title", () => {
    setup({ headerStart: <button type="button">Previous</button> });
    expect(screen.getByRole("button", { name: "Previous" })).toBeInTheDocument();
  });

  it("forwards the ref to the positioned wrapper", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <DetailPanel ref={ref} title="Rock" onClose={() => {}}>
        x
      </DetailPanel>,
    );
    expect(ref.current).toHaveAttribute("data-detail-panel");
  });

  describe("escape", () => {
    it("closes on Escape", () => {
      const { onClose } = setup();
      fireEvent.keyDown(document, { key: "Escape" });
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("leaves expanded mode before closing", () => {
      const onExpandedChange = vi.fn();
      const { onClose } = setup({ expanded: true, onExpandedChange, aside: <p>aside</p> });
      fireEvent.keyDown(document, { key: "Escape" });
      expect(onExpandedChange).toHaveBeenCalledWith(false);
      expect(onClose).not.toHaveBeenCalled();
    });

    it("ignores Escape pressed in a field", () => {
      const { onClose } = setup({ headerActions: <input aria-label="search" /> });
      fireEvent.keyDown(screen.getByLabelText("search"), { key: "Escape" });
      expect(onClose).not.toHaveBeenCalled();
    });

    it("ignores Escape when closeOnEscape is off", () => {
      const first = setup({ closeOnEscape: false });
      fireEvent.keyDown(document, { key: "Escape" });
      expect(first.onClose).not.toHaveBeenCalled();
    });

    it("ignores Escape while collapsed", () => {
      const { onClose } = setup({ collapsed: true });
      fireEvent.keyDown(document, { key: "Escape" });
      expect(onClose).not.toHaveBeenCalled();
    });
  });

  describe("sheet rests", () => {
    const grabber = () => screen.getByRole("button", { name: "Resize panel" });
    const shell = () => screen.getByRole("complementary", { name: "Rock" }).parentElement!;
    const content = () => screen.getByText("body").closest("[data-panel-content]");

    // Frames are queued and run by hand, so a test sees exactly what the browser would paint.
    let frames: FrameRequestCallback[] = [];
    const flushFrames = () => {
      const queued = frames;
      frames = [];
      queued.forEach((callback) => callback(0));
    };

    beforeEach(() => {
      mockSheetLayout();
      vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
      vi.stubGlobal("cancelAnimationFrame", () => {});
    });
    afterEach(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "offsetParent");
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    function drag(from: number, to: number) {
      fireEvent.pointerDown(grabber(), { clientY: from, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: to, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: to, isPrimary: true });
    }

    it("marks the shell while a drag runs and clears the marker when the rest transition ends", () => {
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 500, isPrimary: true });
      expect(shell()).toHaveAttribute("data-sheet-resizing");
      // Released short of a rest, so the sheet still has to travel.
      fireEvent.pointerUp(grabber(), { clientY: 250, isPrimary: true });
      expect(shell()).toHaveAttribute("data-sheet-resizing");
      const end = new Event("transitionend", { bubbles: true });
      Object.defineProperty(end, "propertyName", { value: "transform" });
      fireEvent(shell(), end);
      expect(shell()).not.toHaveAttribute("data-sheet-resizing");
    });

    it("reaches the rest after the fallback when the settle reports no transitionend", () => {
      vi.useFakeTimers();
      try {
        setup();
        drag(200, 250);
        expect(shell()).toHaveAttribute("data-sheet-resizing");
        act(() => void vi.advanceTimersByTime(300));
        expect(shell()).not.toHaveAttribute("data-sheet-resizing");
      } finally {
        vi.useRealTimers();
      }
    });

    it("clears the marker when the host expands the panel mid-drag", () => {
      const onClose = vi.fn();
      const view = render(
        <DetailPanel title="Rock" onClose={onClose}>
          <p>body</p>
        </DetailPanel>,
      );
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 500, isPrimary: true });
      expect(shell()).toHaveAttribute("data-sheet-resizing");
      view.rerender(
        <DetailPanel title="Rock" onClose={onClose} expanded>
          <p>body</p>
        </DetailPanel>,
      );
      expect(shell()).not.toHaveAttribute("data-sheet-resizing");
      expect(shell().style.height).toBe("");
    });

    function expectAtRest() {
      expect(shell()).not.toHaveAttribute("data-sheet-resizing");
      expect([shell().style.height, shell().style.transform, shell().style.willChange, shell().style.transition]).toEqual(["", "", "", ""]);
    }

    it("returns to its rest when a second pointer aborts the drag", () => {
      vi.useFakeTimers();
      try {
        setup();
        fireEvent.pointerDown(grabber(), { clientY: 200, pointerId: 1, isPrimary: true });
        fireEvent.pointerMove(grabber(), { clientY: 500, pointerId: 1, isPrimary: true });
        fireEvent.pointerDown(grabber(), { clientY: 200, pointerId: 2, isPrimary: false });
        fireEvent.pointerUp(grabber(), { clientY: 500, pointerId: 1, isPrimary: true });
        act(() => void vi.advanceTimersByTime(300));
        expectAtRest();
        expect(shell()).toHaveClass("max-md:transition-[height,transform]");
        expect(shell()).toHaveAttribute("data-sheet-position", "peek");
      } finally {
        vi.useRealTimers();
      }
    });

    it.each([{ expanded: true }, { collapsed: true }])("drops the drag when the host changes to %o mid-drag", (change) => {
      const onClose = vi.fn();
      const panel = (props: object) => (
        <DetailPanel title="Rock" onClose={onClose} {...props}>
          <p>body</p>
        </DetailPanel>
      );
      const view = render(panel({}));
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 500, isPrimary: true });
      flushFrames();
      view.rerender(panel(change));
      expectAtRest();
    });

    it("drops the drag when the viewport leaves the sheet layout mid-drag", () => {
      let sheetViewport = true;
      const listeners = new Set<() => void>();
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query.includes("max-width") && sheetViewport,
        addEventListener: (_: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
      }));
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 500, isPrimary: true });
      flushFrames();
      act(() => {
        sheetViewport = false;
        listeners.forEach((listener) => listener());
      });
      expectAtRest();
    });

    it("leaves a tap without a drag unmarked", () => {
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 200, isPrimary: true });
      expect(shell()).not.toHaveAttribute("data-sheet-resizing");
    });

    it("settles at title-only on a downward drag from peek, and keeps the panel open", () => {
      const { onClose } = setup();
      drag(200, 500);
      expect(onClose).not.toHaveBeenCalled();
      expect(shell()).toHaveAttribute("data-sheet-position", "title");
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
      expect(content()).toHaveClass("max-md:hidden");
    });

    it("follows the finger from a short movement, without a jump", () => {
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 210, isPrimary: true });
      flushFrames();
      expect(shell().style.transform).toBe("translateY(calc(100% - 310px))");
      expect(shell().style.height).toBe("100%");
      expect(shell()).not.toHaveClass("max-md:transition-[height,transform]");
    });

    it("ignores movements under the intent distance", () => {
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 204, isPrimary: true });
      flushFrames();
      expect(shell().style.height).toBe("");
      expect(shell()).toHaveClass("max-md:transition-[height,transform]");
    });

    it("writes one position per frame, however many moves precede it", () => {
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 220, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 240, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 260, isPrimary: true });
      expect(frames).toHaveLength(1);
      flushFrames();
      expect(shell().style.transform).toBe("translateY(calc(100% - 260px))");
    });

    it("releases to the nearest rest and drops the inline styles", () => {
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 500, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 500, isPrimary: true });
      expect(shell()).toHaveAttribute("data-sheet-position", "title");
      expect(shell().style.height).toBe("");
      flushFrames();
      expect(shell().style.height).toBe("");
    });

    it("settles at full on an upward drag from peek", () => {
      setup();
      drag(500, 150);
      expect(shell()).toHaveAttribute("data-sheet-position", "full");
      expect(grabber()).toHaveAttribute("aria-expanded", "true");
      expect(content()).not.toHaveClass("max-md:hidden");
    });

    it("stays at peek for a short drag", () => {
      setup();
      drag(200, 215);
      expect(shell()).toHaveAttribute("data-sheet-position", "peek");
    });

    it("leaves no inline transition when a key lands before the drag renders", () => {
      vi.useFakeTimers();
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      act(() => {
        fireEvent.pointerMove(grabber(), { clientY: 500, isPrimary: true });
        fireEvent.keyDown(grabber(), { key: "ArrowUp" });
      });
      act(() => void vi.advanceTimersByTime(300));
      expect(shell()).not.toHaveAttribute("data-sheet-resizing");
      expect(shell().getAttribute("style") ?? "").toBe("");
      vi.useRealTimers();
    });

    it("keeps the rest when the drag is cancelled", () => {
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 500, isPrimary: true });
      fireEvent.pointerCancel(grabber(), { clientY: 500, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 500, isPrimary: true });
      expect(shell()).toHaveAttribute("data-sheet-position", "peek");
    });

    it("taps leave title for peek, then toggle peek and full", () => {
      setup();
      drag(200, 500);
      // The click that ends a drag is swallowed; a tap is a press without travel followed by a click.
      const tap = () => {
        fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
        fireEvent.pointerUp(grabber(), { clientY: 200, isPrimary: true });
        fireEvent.click(grabber());
      };
      tap();
      expect(shell()).toHaveAttribute("data-sheet-position", "peek");
      tap();
      expect(shell()).toHaveAttribute("data-sheet-position", "full");
    });

    it("toggles on a tap whose finger wandered a few pixels", () => {
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerMove(grabber(), { clientY: 208, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 208, isPrimary: true });
      fireEvent.click(grabber());
      expect(shell()).toHaveAttribute("data-sheet-position", "full");
    });

    it("steps between rests with the arrow keys and jumps with Home and End", () => {
      setup();
      fireEvent.keyDown(grabber(), { key: "ArrowDown" });
      expect(shell()).toHaveAttribute("data-sheet-position", "title");
      fireEvent.keyDown(grabber(), { key: "ArrowDown" });
      expect(shell()).toHaveAttribute("data-sheet-position", "title");
      fireEvent.keyDown(grabber(), { key: "ArrowUp" });
      expect(shell()).toHaveAttribute("data-sheet-position", "peek");
      fireEvent.keyDown(grabber(), { key: "Home" });
      expect(shell()).toHaveAttribute("data-sheet-position", "full");
      fireEvent.keyDown(grabber(), { key: "End" });
      expect(shell()).toHaveAttribute("data-sheet-position", "title");
    });

    it("reopens at peek after a close", () => {
      const onClose = vi.fn();
      const view = render(
        <DetailPanel title="Rock" onClose={onClose}>
          <p>body</p>
        </DetailPanel>,
      );
      drag(200, 500);
      view.rerender(
        <DetailPanel title="Rock" onClose={onClose} collapsed>
          <p>body</p>
        </DetailPanel>,
      );
      view.rerender(
        <DetailPanel title="Rock" onClose={onClose}>
          <p>body</p>
        </DetailPanel>,
      );
      expect(shell()).toHaveAttribute("data-sheet-position", "peek");
    });

    it("picks the nearest rest, a tie going to peek", () => {
      const heights = { title: 80, peek: 320, full: 760 };
      expect([130, 200, 400, 540, 700].map((height) => nearestSheetPosition(height, heights))).toEqual([
        "title",
        "peek",
        "peek",
        "peek",
        "full",
      ]);
    });
  });

  describe("expanded", () => {
    it("shows the aside next to the body", () => {
      setup({ expanded: true, aside: <p>aside</p> });
      expect(screen.getByText("aside")).toBeInTheDocument();
      expect(screen.getByText("body")).toBeInTheDocument();
    });

    it("hides the aside when not expanded", () => {
      setup({ aside: <p>aside</p> });
      expect(screen.queryByText("aside")).not.toBeInTheDocument();
    });
  });

  describe("sheet grabber", () => {
    const grabber = () => screen.getByRole("button", { name: "Resize panel" });

    it("toggles between peek and full on click", () => {
      setup();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
      fireEvent.click(grabber());
      expect(grabber()).toHaveAttribute("aria-expanded", "true");
      fireEvent.click(grabber());
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("rises to full on an upward drag", () => {
      setup();
      fireEvent.pointerDown(grabber(), { clientY: 300, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.click(grabber());
      expect(grabber()).toHaveAttribute("aria-expanded", "true");
    });

    it("settles at title on a downward drag from peek instead of closing", () => {
      const { onClose } = setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 300, isPrimary: true });
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
      expect(document.querySelector("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "title");
    });

    it("rises one step on an upward drag from title without measured rests", () => {
      const { onClose } = setup();
      fireEvent.keyDown(grabber(), { key: "End" });
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 100, isPrimary: true });
      expect(onClose).not.toHaveBeenCalled();
      expect(document.querySelector("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "peek");
    });

    it("stays at title on a further downward drag without measured rests", () => {
      const { onClose } = setup();
      fireEvent.keyDown(grabber(), { key: "End" });
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 300, isPrimary: true });
      expect(onClose).not.toHaveBeenCalled();
      expect(document.querySelector("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "title");
    });

    it("returns to peek instead of closing on a downward drag from full", () => {
      const { onClose } = setup();
      fireEvent.click(grabber());
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 300, isPrimary: true });
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("ignores short drags", () => {
      const { onClose } = setup();
      fireEvent.pointerDown(grabber(), { clientY: 200, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientY: 210, isPrimary: true });
      expect(onClose).not.toHaveBeenCalled();
    });

    it("ignores horizontal drags", () => {
      const { onClose } = setup();
      fireEvent.pointerDown(grabber(), { clientX: 100, clientY: 200, isPrimary: true });
      fireEvent.pointerUp(grabber(), { clientX: 200, clientY: 240, isPrimary: true });
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("takes the header accent so the sheet reads as one band", () => {
      setup({ headerAccent: { background: "rgb(255, 0, 0)", color: "rgb(255, 255, 255)" } });
      expect(grabber()).toHaveStyle({ backgroundColor: "rgb(255, 0, 0)", color: "rgb(255, 255, 255)" });
    });

    it("takes the overlaid header accent through the same variables below md", () => {
      setup({
        titleInSearch: true,
        cover: <img src="/cover.jpg" alt="Rock cover" />,
        headerAccent: { background: "rgb(255, 0, 0)", color: "rgb(255, 255, 255)" },
      });
      expect(grabber()).toHaveStyle("--panel-header-bg: rgb(255, 0, 0); --panel-header-fg: rgb(255, 255, 255)");
      expect(grabber()).toHaveClass("max-md:bg-[var(--panel-header-bg)]");
    });

    it("is absent when sheet is off or the panel is expanded", () => {
      setup({ sheet: false });
      expect(screen.queryByRole("button", { name: "Resize panel" })).not.toBeInTheDocument();
    });
  });

  describe("sheet header drag", () => {
    let sheetViewport = true;
    beforeEach(() => {
      sheetViewport = true;
      vi.stubGlobal("matchMedia", () => ({ matches: sheetViewport, addEventListener() {}, removeEventListener() {} }));
    });
    afterEach(() => vi.unstubAllGlobals());

    const grabber = () => screen.getByRole("button", { name: "Resize panel" });
    const header = () => screen.getByRole("heading", { name: "Rock" }).closest("header")!;
    const close = () => screen.getByRole("button", { name: "Close" });
    const drag = (from: Element, dy: number, dx = 0) => {
      fireEvent.pointerDown(from, { clientX: 100, clientY: 300, isPrimary: true });
      fireEvent.pointerUp(from, { clientX: 100 + dx, clientY: 300 + dy, isPrimary: true });
    };

    it("rises to full on an upward drag from the header", () => {
      setup();
      drag(header(), -100);
      expect(grabber()).toHaveAttribute("aria-expanded", "true");
    });

    it("settles at title on a downward drag from the header instead of closing", () => {
      const { onClose } = setup();
      fireEvent.pointerDown(screen.getByRole("heading", { name: "Rock" }), { clientX: 100, clientY: 300, isPrimary: true });
      fireEvent.pointerUp(header(), { clientX: 100, clientY: 400, isPrimary: true });
      expect(onClose).not.toHaveBeenCalled();
      expect(document.querySelector("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "title");
    });

    it("drags the header inside a host that opts into the sheet viewport above md", () => {
      sheetViewport = false;
      const onClose = vi.fn();
      render(
        <div data-sheet-viewport="">
          <DetailPanel title="Rock" onClose={onClose}>
            <p>body</p>
          </DetailPanel>
        </div>,
      );
      drag(header(), 100);
      expect(onClose).not.toHaveBeenCalled();
      expect(document.querySelector("[data-detail-panel]")).toHaveAttribute("data-sheet-position", "title");
    });

    it("returns to peek instead of closing on a downward drag from full", () => {
      const { onClose } = setup();
      fireEvent.click(grabber());
      drag(header(), 100);
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("does not start a drag on Close", () => {
      setup();
      drag(close(), -100);
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("does not start a drag on header actions or links", () => {
      setup({ headerActions: <button type="button">Act</button>, headerStart: <a href="/back">Back</a> });
      drag(screen.getByRole("button", { name: "Act" }), -100);
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
      drag(screen.getByRole("link", { name: "Back" }), -100);
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("keeps taps on Close as clicks", () => {
      const { onClose } = setup();
      drag(close(), 0);
      fireEvent.click(close());
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("does nothing on a tap on the header", () => {
      const { onClose } = setup();
      drag(header(), 0);
      fireEvent.click(header());
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("ignores short drags on the header", () => {
      const { onClose } = setup();
      drag(header(), 20);
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("ignores horizontal drags on the header", () => {
      const { onClose } = setup();
      drag(header(), 40, 100);
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("does not drag the header above md", () => {
      sheetViewport = false;
      const { onClose } = setup();
      drag(header(), -100);
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("is off when the panel is not a sheet", () => {
      const { onClose } = setup({ sheet: false });
      drag(header(), 100);
      expect(onClose).not.toHaveBeenCalled();
      expect(header()).not.toHaveClass("max-md:touch-none");
    });

    it("ignores a secondary touch pointer on the header", () => {
      const { onClose } = setup();
      fireEvent.pointerDown(header(), { clientY: 300, isPrimary: false });
      fireEvent.pointerUp(header(), { clientY: 100, isPrimary: false });
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("does not reuse the origin of a finished header drag", () => {
      setup();
      drag(header(), -100);
      fireEvent.pointerDown(screen.getByText("body"), { clientX: 100, clientY: 400, isPrimary: true });
      fireEvent.pointerUp(header(), { clientX: 100, clientY: 500, isPrimary: true });
      expect(grabber()).toHaveAttribute("aria-expanded", "true");
    });

    it("ignores a pointerup from another pointer", () => {
      const { onClose } = setup();
      fireEvent.pointerDown(header(), { clientY: 300, isPrimary: true, pointerId: 1 });
      fireEvent.pointerUp(header(), { clientY: 100, isPrimary: true, pointerId: 2 });
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("does not reuse an abandoned grabber press for a later header tap", () => {
      const { onClose } = setup();
      fireEvent.pointerDown(grabber(), { clientY: 300, isPrimary: true });
      fireEvent.pointerDown(close(), { clientY: 500, isPrimary: true });
      fireEvent.pointerUp(close(), { clientY: 100, isPrimary: true });
      expect(onClose).not.toHaveBeenCalled();
      expect(grabber()).toHaveAttribute("aria-expanded", "false");
    });

    it("stops the browser from panning the header while it drags the sheet", () => {
      setup();
      expect(header()).toHaveClass("max-md:touch-none");
    });
  });

  describe("edge tab", () => {
    it("renders the tab buttons wired to the panel", () => {
      const onClick = vi.fn();
      setup({ edgeTab: { edge: { label: "Hide panel", onClick }, center: null } });
      const button = screen.getByRole("button", { name: "Hide panel" });
      expect(button).toHaveAttribute("aria-controls", screen.getByLabelText("Rock", { selector: "aside" }).id);
      fireEvent.click(button);
      expect(onClick).toHaveBeenCalled();
    });
  });

  describe("body spacing", () => {
    it("sets the horizontal margin and section gap on the body", () => {
      setup();
      expect(screen.getByText("body").parentElement).toHaveClass("px-panel-x", "gap-panel-gap");
    });

    it("sets them on the header", () => {
      setup();
      expect(screen.getByRole("heading", { name: "Rock" }).parentElement).toHaveClass("px-panel-x");
    });

    it("sets them on both aside columns", () => {
      setup({ expanded: true, aside: <p>side</p> });
      expect(screen.getByText("body").parentElement).toHaveClass("px-panel-x", "gap-panel-gap");
      expect(screen.getByText("side").parentElement).toHaveClass("px-panel-x", "gap-panel-gap");
    });
  });

  describe("header action group", () => {
    let sheetViewport = true;
    beforeEach(() => {
      sheetViewport = true;
      vi.stubGlobal("matchMedia", () => ({ matches: sheetViewport, addEventListener() {}, removeEventListener() {} }));
    });
    afterEach(() => {
      document.body.removeAttribute("data-sheet-viewport");
      vi.unstubAllGlobals();
    });

    const accent = { background: "rgb(1, 2, 3)", color: "rgb(4, 5, 6)" };
    const share = <ActionCircleButton aria-label="Share Rock" icon={<svg />} />;
    const close = () => screen.getByRole("button", { name: "Close" });

    it("groups header actions and Close as circles colored from the accent below md", () => {
      setup({ headerActions: share, headerAccent: accent });
      const group = close().parentElement!;
      expect(group).toHaveAttribute("data-action-circle-group");
      expect(screen.getByRole("button", { name: "Share Rock" }).parentElement).toBe(group);
      expect(group.style.getPropertyValue("--action-button-surface")).toBe("color-mix(in srgb, rgb(1, 2, 3) 88%, white)");
      expect(group.style.getPropertyValue("--action-button-surface-active")).toBe("color-mix(in srgb, rgb(1, 2, 3) 66%, white)");
      expect(group.style.getPropertyValue("--action-button-fg")).toBe("rgb(4, 5, 6)");
      expect(group.style.getPropertyValue("--action-button-disk")).toBe("2rem");
      expect(group.style.gap).toBe("calc(15px - var(--layout-touch-target) + var(--action-button-disk))");
      expect(group.style.marginRight).toBe("calc(15px - (var(--layout-touch-target) - var(--action-button-disk)) / 2 - var(--layout-panel-pad-x))");
      expect(close()).toHaveClass("group", "[[data-action-circle-group]_&]:h-[var(--layout-touch-target)]");
    });

    it("leaves the circles on their neutral colors without an accent", () => {
      setup();
      const group = close().parentElement!;
      expect(group).toHaveAttribute("data-action-circle-group");
      expect(group.style.getPropertyValue("--action-button-surface")).toBe("");
      expect(group.style.getPropertyValue("--action-button-surface-active")).toBe("");
      expect(group.style.getPropertyValue("--action-button-fg")).toBe("");
    });

    it("hides a grouped Close from md in the title row when titleInSearch is set", () => {
      setup({ titleInSearch: true });
      expect(close()).toHaveClass("md:[&:not([data-sheet-viewport]_*)]:hidden");
    });

    it("does not group from md up or when sheet is off", () => {
      setup({ sheet: false });
      expect(close().parentElement).not.toHaveAttribute("data-action-circle-group");
      cleanup();
      sheetViewport = false;
      setup();
      expect(close().parentElement).not.toHaveAttribute("data-action-circle-group");
    });

    it("groups in a sheet-viewport host at any width, and ungroups when the host drops the attribute", async () => {
      sheetViewport = false;
      document.body.setAttribute("data-sheet-viewport", "");
      setup({ headerActions: share });
      const group = close().parentElement!;
      expect(group).toHaveAttribute("data-action-circle-group");
      expect(screen.getByRole("button", { name: "Share Rock" }).parentElement).toBe(group);

      await act(async () => document.body.removeAttribute("data-sheet-viewport"));
      expect(close().parentElement).not.toHaveAttribute("data-action-circle-group");
    });
  });

  describe("useDetailPanelSheetLayout", () => {
    let sheetViewport = true;
    beforeEach(() => {
      sheetViewport = true;
      vi.stubGlobal("matchMedia", () => ({ matches: sheetViewport, addEventListener() {}, removeEventListener() {} }));
    });
    afterEach(() => {
      document.body.removeAttribute("data-sheet-viewport");
      vi.unstubAllGlobals();
    });

    function Probe({ name }: { name: string }) {
      return <output data-testid={name}>{String(useDetailPanelSheetLayout())}</output>;
    }
    const probes = (props: Partial<React.ComponentProps<typeof DetailPanel>> = {}) => {
      render(
        <DetailPanel title="Rock" onClose={() => {}} headerActions={<Probe name="header" />} {...props}>
          <Probe name="body" />
        </DetailPanel>,
      );
      return [screen.getByTestId("header").textContent, screen.getByTestId("body").textContent];
    };

    it("is true below md", () => {
      expect(probes()).toEqual(["true", "true"]);
    });

    it("is true in a sheet-viewport host from md", () => {
      sheetViewport = false;
      document.body.setAttribute("data-sheet-viewport", "");
      expect(probes()).toEqual(["true", "true"]);
    });

    it("is false on desktop", () => {
      sheetViewport = false;
      expect(probes()).toEqual(["false", "false"]);
    });

    it("is false when sheet is off", () => {
      expect(probes({ sheet: false })).toEqual(["false", "false"]);
    });

    it("is false outside a panel", () => {
      render(<Probe name="outside" />);
      expect(screen.getByTestId("outside")).toHaveTextContent("false");
    });
  });

  describe("extend control", () => {
    let sheetViewport = true;
    beforeEach(() => {
      sheetViewport = true;
      vi.stubGlobal("matchMedia", () => ({ matches: sheetViewport, addEventListener() {}, removeEventListener() {} }));
    });
    afterEach(() => {
      document.body.removeAttribute("data-sheet-viewport");
      vi.unstubAllGlobals();
    });

    const share = <ActionCircleButton aria-label="Share Rock" icon={<svg />} />;
    const hostTab = { edge: { label: "Hide panel", onClick: () => {} }, center: null };
    const close = () => screen.getByRole("button", { name: "Close" });
    const extend = () => screen.getByRole("button", { name: "Extend panel" });
    const shrink = () => screen.getByRole("button", { name: "Shrink panel" });
    const absent = (name: string) => expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();

    it("is not offered below md, where the drag handle resizes the sheet", () => {
      setup({ headerActions: share, onExpandedChange: vi.fn(), edgeTab: hostTab });
      const group = close().parentElement!;
      expect(Array.from(group.children, (child) => child.getAttribute("aria-label"))).toEqual(["Share Rock", "Close"]);
      absent("Extend panel");
      absent("Hide panel");
    });

    it("ends the expanded state below md and tells the host", () => {
      const onExpandedChange = vi.fn();
      setup({ expanded: true, aside: <p>aside</p>, onExpandedChange, edgeTab: hostTab });
      expect(onExpandedChange).toHaveBeenCalledWith(false);
      absent("Shrink panel");
      expect(screen.queryByText("aside")).not.toBeInTheDocument();
      const shell = screen.getByRole("complementary").parentElement;
      expect(shell).toHaveAttribute("data-expanded", "false");
      expect(shell).toHaveAttribute("data-sheet-position", "peek");
    });

    it("is an icon button colored from the accent from md without an edge tab", () => {
      sheetViewport = false;
      setup({ onExpandedChange: vi.fn(), headerAccent: { background: "rgb(1, 2, 3)", color: "rgb(4, 5, 6)" } });
      expect(extend().parentElement).not.toHaveAttribute("data-action-circle-group");
      expect(extend()).not.toHaveClass("group");
      for (const button of [extend(), close()]) {
        expect(button.style.color).toBe("inherit");
        expect(button.style.getPropertyValue("--action-button-surface-active")).toBe("color-mix(in srgb, rgb(1, 2, 3) 66%, white)");
        expect(button).toHaveClass("hover:bg-[var(--action-button-surface-active)]", "focus-visible:bg-[var(--action-button-surface-active)]");
        expect(button).not.toHaveClass("hover:bg-[var(--color-surface-muted)]");
      }
    });

    it("limits the accent active color of a header over a cover to where the header is tinted", () => {
      sheetViewport = false;
      setup({ onExpandedChange: vi.fn(), titleInSearch: true, cover: <img src="/cover.jpg" alt="" />, headerAccent: { background: "rgb(1, 2, 3)", color: "rgb(4, 5, 6)" } });
      expect(extend()).toHaveClass("max-md:hover:bg-[var(--action-button-surface-active)]", "[[data-sheet-viewport]_&]:hover:bg-[var(--action-button-surface-active)]", "hover:bg-[var(--color-surface-muted)]");
      expect(extend()).not.toHaveClass("hover:bg-[var(--action-button-surface-active)]");
    });

    it("leaves the host its edge tab from md, open or collapsed", () => {
      sheetViewport = false;
      setup({ onExpandedChange: vi.fn(), edgeTab: hostTab });
      absent("Extend panel");
      expect(screen.getByRole("button", { name: "Hide panel" })).toBeInTheDocument();
      cleanup();
      setup({ collapsed: true, onExpandedChange: vi.fn(), edgeTab: hostTab });
      expect(screen.getByRole("button", { name: "Hide panel" })).toBeInTheDocument();
    });

    it("offers only Shrink panel on the edge tab of an expanded panel from md", () => {
      sheetViewport = false;
      const onExpandedChange = vi.fn();
      setup({ expanded: true, onExpandedChange, edgeTab: hostTab });
      absent("Hide panel");
      expect(screen.getAllByRole("button", { name: "Shrink panel" })).toHaveLength(1);
      expect(shrink().closest("header")).toBeNull();
      fireEvent.click(shrink());
      expect(onExpandedChange).toHaveBeenCalledWith(false);
    });

    it("is not offered inside a sheet host from md, and returns to the edge tab when the host drops it", async () => {
      sheetViewport = false;
      document.body.setAttribute("data-sheet-viewport", "");
      setup({ onExpandedChange: vi.fn(), edgeTab: hostTab });
      absent("Extend panel");
      absent("Hide panel");
      await act(async () => document.body.removeAttribute("data-sheet-viewport"));
      absent("Extend panel");
      expect(screen.getByRole("button", { name: "Hide panel" })).toBeInTheDocument();
    });

    it("ends the expanded state when a sheet host appears from md", async () => {
      sheetViewport = false;
      const onExpandedChange = vi.fn();
      setup({ expanded: true, aside: <p>aside</p>, onExpandedChange, edgeTab: hostTab });
      expect(onExpandedChange).not.toHaveBeenCalled();
      await act(async () => document.body.setAttribute("data-sheet-viewport", ""));
      expect(onExpandedChange).toHaveBeenCalledExactlyOnceWith(false);
      expect(screen.queryByText("aside")).not.toBeInTheDocument();
      expect(screen.getByRole("complementary").parentElement).toHaveAttribute("data-expanded", "false");
      document.body.removeAttribute("data-sheet-viewport");
    });

    it("renders nothing without onExpandedChange", () => {
      setup();
      absent("Extend panel");
      cleanup();
      setup({ expanded: true, edgeTab: hostTab });
      absent("Shrink panel");
      expect(screen.getByRole("button", { name: "Hide panel" })).toBeInTheDocument();
    });
  });
});

describe("sheet body drag", () => {
  let sheetViewport = true;
  let frames: FrameRequestCallback[] = [];
  const grabber = () => screen.getByRole("button", { name: "Resize panel" });
  const shell = () => screen.getByRole("complementary", { name: "Rock" }).parentElement!;
  const body = () => screen.getByText("body");
  const content = () => body().closest("[data-panel-content]")!;
  const bodyWrapper = () => body().parentElement!;

  beforeEach(() => {
    sheetViewport = true;
    frames = [];
    mockSheetLayout();
    vi.stubGlobal("matchMedia", () => ({ matches: sheetViewport, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal("cancelAnimationFrame", () => {});
  });
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "offsetParent");
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function bodyDrag(from: number, to: number) {
    fireEvent.pointerDown(body(), { clientY: from, isPrimary: true });
    fireEvent.pointerMove(body(), { clientY: to, isPrimary: true });
    fireEvent.pointerUp(body(), { clientY: to, isPrimary: true });
  }

  it("moves the sheet from peek on an upward drag of the body", () => {
    setup();
    bodyDrag(500, 150);
    expect(shell()).toHaveAttribute("data-sheet-position", "full");
  });

  it("settles at title on a downward drag of the body from peek, keeping the panel open", () => {
    const { onClose } = setup();
    bodyDrag(200, 500);
    expect(onClose).not.toHaveBeenCalled();
    expect(shell()).toHaveAttribute("data-sheet-position", "title");
  });

  it("leaves a short body movement at peek", () => {
    setup();
    bodyDrag(200, 215);
    expect(shell()).toHaveAttribute("data-sheet-position", "peek");
  });

  it("does not move the sheet on a body tap", () => {
    setup();
    fireEvent.pointerDown(body(), { clientY: 200, isPrimary: true });
    fireEvent.pointerUp(body(), { clientY: 200, isPrimary: true });
    expect(shell()).toHaveAttribute("data-sheet-position", "peek");
  });

  it("keeps the rest when a body drag is cancelled", () => {
    setup();
    fireEvent.pointerDown(body(), { clientY: 200, isPrimary: true });
    fireEvent.pointerMove(body(), { clientY: 500, isPrimary: true });
    fireEvent.pointerCancel(body(), { clientY: 500, isPrimary: true });
    fireEvent.pointerUp(body(), { clientY: 500, isPrimary: true });
    expect(shell()).toHaveAttribute("data-sheet-position", "peek");
  });

  it("does not resize from a body drag at full, where the body scrolls", () => {
    setup();
    fireEvent.click(grabber());
    expect(shell()).toHaveAttribute("data-sheet-position", "full");
    bodyDrag(200, 500);
    expect(shell()).toHaveAttribute("data-sheet-position", "full");
  });

  it("locks the body and touch action only at peek", () => {
    setup();
    expect(content()).toHaveClass("max-md:touch-none");
    expect(bodyWrapper()).toHaveClass("max-md:overflow-hidden");
    fireEvent.click(grabber());
    expect(content()).not.toHaveClass("max-md:touch-none");
    expect(bodyWrapper()).not.toHaveClass("max-md:overflow-hidden");
  });

  it("does not resize from a pointerup on the body after a finished body drag", () => {
    setup();
    bodyDrag(200, 500);
    expect(shell()).toHaveAttribute("data-sheet-position", "title");
    fireEvent.pointerUp(body(), { clientY: 150, isPrimary: true });
    expect(shell()).toHaveAttribute("data-sheet-position", "title");
  });

  it("leaves peek on a mouse drag of the body", () => {
    setup();
    fireEvent.pointerDown(body(), { clientY: 500, isPrimary: true, pointerType: "mouse" });
    fireEvent.pointerMove(body(), { clientY: 150, isPrimary: true, pointerType: "mouse" });
    fireEvent.pointerUp(body(), { clientY: 150, isPrimary: true, pointerType: "mouse" });
    expect(shell()).toHaveAttribute("data-sheet-position", "peek");
  });

  it("ignores body drags outside a sheet viewport", () => {
    sheetViewport = false;
    setup();
    bodyDrag(200, 500);
    expect(shell()).toHaveAttribute("data-sheet-position", "peek");
  });

  it("does not take the body gesture for a panel that is not a sheet", () => {
    setup({ sheet: false });
    expect(content()).not.toHaveClass("max-md:touch-none");
    expect(bodyWrapper()).not.toHaveClass("max-md:overflow-hidden");
  });
});

describe("PanelBleed", () => {
  it("cancels the panel margin", () => {
    render(<PanelBleed data-testid="bleed" />);
    expect(screen.getByTestId("bleed")).toHaveClass("-mx-panel-x");
    expect(screen.getByTestId("bleed")).not.toHaveClass("px-panel-x");
  });

  it("re-applies the margin inside when padded", () => {
    render(<PanelBleed padded data-testid="bleed" />);
    expect(screen.getByTestId("bleed")).toHaveClass("-mx-panel-x", "px-panel-x");
  });
});

describe("PanelStack", () => {
  it("keeps the panel gap between its children", () => {
    render(<PanelStack data-testid="stack" className="extra" />);
    expect(screen.getByTestId("stack")).toHaveClass("flex", "flex-col", "gap-panel-gap", "extra");
  });
});
