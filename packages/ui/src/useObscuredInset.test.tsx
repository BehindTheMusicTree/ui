import { act, render, screen, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { measureOpenPanelInset, useObscuredInset, useOpenPanelInset } from "./useObscuredInset";

const rect = (r: Partial<DOMRect>) => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, ...r }) as DOMRect;

let sheetViewport = false;
let measureResize: () => void;

beforeEach(() => {
  sheetViewport = false;
  vi.stubGlobal("matchMedia", () => ({ matches: sheetViewport, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) { measureResize = callback; }
      observe() {}
      disconnect() {}
    },
  );
});

function Probe({ data, panel, canvas, edge }: { data: Record<string, string>; panel: DOMRect; canvas: DOMRect; edge?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inset = useObscuredInset(ref);
  return (
    <div data-testid="canvas" ref={(el) => {
        if (el) el.getBoundingClientRect = () => canvas;
      }}>
      <div
        ref={(el) => {
          (ref as { current: HTMLDivElement | null }).current = el;
          if (!el) return;
          if (edge) el.style.setProperty("--detail-panel-obscured-edge", edge);
          else el.style.removeProperty("--detail-panel-obscured-edge");
          el.getBoundingClientRect = () => panel;
          Object.defineProperty(el, "offsetParent", { configurable: true, get: () => el.parentElement });
        }}
        {...Object.fromEntries(Object.entries(data).map(([k, v]) => [`data-${k}`, v]))}
      />
      <output>{JSON.stringify(inset)}</output>
    </div>
  );
}

const canvas = rect({ left: 100, right: 1100, top: 0, bottom: 800 });

describe("useObscuredInset", () => {
  it("reports the left edge a left panel covers", () => {
    render(<Probe data={{ side: "left", collapsed: "false", sheet: "false" }} panel={rect({ left: 112, right: 520 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"left":420}');
  });

  it("reports the right edge a right panel covers", () => {
    render(<Probe data={{ side: "right", collapsed: "false", sheet: "false" }} panel={rect({ left: 700, right: 1088 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"right":400}');
  });

  it("reports the bottom a sheet covers on a narrow viewport", () => {
    sheetViewport = true;
    render(<Probe data={{ side: "left", collapsed: "false", sheet: "true" }} panel={rect({ top: 480, bottom: 800 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"bottom":320}');
  });

  it("reports the bottom a sheet covers inside a sheet-viewport host on a wide viewport", () => {
    render(
      <div data-sheet-viewport="">
        <Probe data={{ side: "left", collapsed: "false", sheet: "true" }} panel={rect({ top: 480, bottom: 800 })} canvas={canvas} />
      </div>,
    );
    expect(screen.getByRole("status")).toHaveTextContent('{"bottom":320}');
  });

  it("falls back to the side when the sheet is inactive on a wide viewport", () => {
    render(<Probe data={{ side: "left", collapsed: "false", sheet: "true" }} panel={rect({ left: 112, right: 520 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"left":420}');
  });

  it("uses the host CSS edge instead of a narrow bottom sheet", () => {
    sheetViewport = true;
    render(<Probe edge="left" data={{ side: "right", sheet: "true" }} panel={rect({ left: 100, right: 600, top: 400 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"left":500}');
  });

  it("uses the host CSS edge for an expanded panel", () => {
    render(<Probe edge="left" data={{ side: "right", sheet: "false" }} panel={rect({ left: 100, right: 600, top: 0 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"left":500}');
  });

  it("supports a host CSS right edge", () => {
    render(<Probe edge="right" data={{ side: "left" }} panel={rect({ left: 700, right: 1100 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"right":400}');
  });

  it("supports a host CSS bottom edge on a wide viewport", () => {
    render(<Probe edge="bottom" data={{ side: "left" }} panel={rect({ top: 480, bottom: 800 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"bottom":320}');
  });

  it("recomputes the edge after responsive CSS changes", () => {
    sheetViewport = true;
    const props = { data: { sheet: "true" }, panel: rect({ right: 600, top: 400 }), canvas };
    const { rerender } = render(<Probe {...props} edge="left" />);
    expect(screen.getByRole("status")).toHaveTextContent('{"left":500}');
    rerender(<Probe {...props} />);
    act(() => measureResize());
    expect(screen.getByRole("status")).toHaveTextContent('{"bottom":400}');
  });

  it("rejects an invalid host CSS edge", () => {
    const props = { data: { side: "left" }, panel: rect({ right: 600 }), canvas };
    const { rerender } = render(<Probe {...props} edge="left" />);
    rerender(<Probe {...props} edge="top" />);
    expect(() => measureResize()).toThrow("Invalid --detail-panel-obscured-edge: top");
  });

  it("reports nothing while collapsed even with a host CSS edge", () => {
    render(<Probe edge="left" data={{ collapsed: "true" }} panel={rect({ right: 600 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent("{}");
  });

  it("holds the inset during a sheet resize and measures the settled rest once after it", async () => {
    sheetViewport = true;
    const { rerender } = render(<Probe data={{ side: "left", collapsed: "false", sheet: "true" }} panel={rect({ top: 480, bottom: 800 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"bottom":320}');

    rerender(<Probe data={{ side: "left", collapsed: "false", sheet: "true", "sheet-resizing": "" }} panel={rect({ top: 300, bottom: 800 })} canvas={canvas} />);
    act(() => measureResize());
    expect(screen.getByRole("status")).toHaveTextContent('{"bottom":320}');

    rerender(<Probe data={{ side: "left", collapsed: "false", sheet: "true" }} panel={rect({ top: 300, bottom: 800 })} canvas={canvas} />);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent('{"bottom":500}'));
  });

  it("reports nothing while collapsed", () => {
    render(<Probe data={{ side: "left", collapsed: "true", sheet: "false" }} panel={rect({ left: -400, right: 0 })} canvas={canvas} />);
    expect(screen.getByRole("status")).toHaveTextContent("{}");
  });
});

function OpenProbe({ data, layout, canvasSize, edge }: {
  data: Record<string, string>;
  layout: { top?: number; left?: number; width?: number; height?: number };
  canvasSize: { width: number; height: number };
  edge?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inset = useOpenPanelInset(ref);
  return (
    <div data-testid="canvas" ref={(el) => {
        if (el) Object.defineProperties(el, { clientWidth: { value: canvasSize.width }, clientHeight: { value: canvasSize.height } });
      }}>
      <div
        ref={(el) => {
          (ref as { current: HTMLDivElement | null }).current = el;
          if (!el) return;
          if (edge) el.style.setProperty("--detail-panel-obscured-edge", edge);
          else el.style.removeProperty("--detail-panel-obscured-edge");
          Object.defineProperties(el, {
            offsetTop: { configurable: true, value: layout.top ?? 0 },
            offsetLeft: { configurable: true, value: layout.left ?? 0 },
            offsetWidth: { configurable: true, value: layout.width ?? 0 },
            offsetHeight: { configurable: true, value: layout.height ?? 0 },
            offsetParent: { configurable: true, get: () => el.parentElement },
          });
        }}
        {...Object.fromEntries(Object.entries(data).map(([k, v]) => [`data-${k}`, v]))}
      />
      <output>{JSON.stringify(inset)}</output>
    </div>
  );
}

describe("useOpenPanelInset", () => {
  it("reports the bottom a collapsed sheet will cover once open", () => {
    sheetViewport = true;
    render(<OpenProbe data={{ side: "left", collapsed: "true", sheet: "true" }} layout={{ top: 468, height: 312 }} canvasSize={{ width: 390, height: 780 }} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"bottom":312}');
  });

  it("reports the left edge of a collapsed side panel once open", () => {
    render(<OpenProbe data={{ side: "left", collapsed: "true", sheet: "false" }} layout={{ left: 0, width: 408 }} canvasSize={{ width: 1400, height: 900 }} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"left":408}');
  });

  it("reports the right edge of a collapsed right panel once open", () => {
    render(<OpenProbe data={{ side: "right", collapsed: "true", sheet: "false" }} layout={{ left: 900, width: 400 }} canvasSize={{ width: 1400, height: 900 }} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"right":500}');
  });

  it("reports the open coverage of an expanded panel", () => {
    render(<OpenProbe data={{ side: "left", collapsed: "false", expanded: "true" }} layout={{ left: 0, width: 1200 }} canvasSize={{ width: 1400, height: 900 }} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"left":1200}');
  });

  it("reports the open coverage of an expanded panel while collapsed", () => {
    render(<OpenProbe data={{ side: "left", collapsed: "true", expanded: "true" }} layout={{ left: 0, width: 1200 }} canvasSize={{ width: 1400, height: 900 }} />);
    expect(screen.getByRole("status")).toHaveTextContent('{"left":1200}');
  });
});

describe("measureOpenPanelInset", () => {
  function collapsedPanel(data: Record<string, string>, layout: Record<string, number>, canvasSize: Record<string, number>) {
    const host = document.createElement("div");
    const panel = document.createElement("div");
    host.appendChild(panel);
    Object.assign(panel.dataset, { collapsed: "true", ...data });
    for (const [key, value] of Object.entries(canvasSize)) Object.defineProperty(host, key, { value });
    for (const [key, value] of Object.entries(layout)) Object.defineProperty(panel, key, { value });
    Object.defineProperty(panel, "offsetParent", { value: host });
    return panel;
  }

  it("measures a collapsed sheet as open", () => {
    sheetViewport = true;
    const panel = collapsedPanel({ side: "left", sheet: "true" }, { offsetTop: 468 }, { clientHeight: 780 });
    expect(measureOpenPanelInset(panel)).toEqual({ bottom: 312 });
  });

  it("measures a dragged sheet where its transform puts it", () => {
    sheetViewport = true;
    const panel = collapsedPanel({ side: "left", sheet: "true", sheetResizing: "" }, { offsetTop: 0 }, { clientHeight: 780 });
    panel.getBoundingClientRect = () => rect({ top: 468 });
    expect(measureOpenPanelInset(panel)).toEqual({ bottom: 312 });
  });

  it("measures a collapsed side panel as open", () => {
    const panel = collapsedPanel({ side: "left" }, { offsetLeft: 0, offsetWidth: 408 }, { clientWidth: 1400 });
    expect(measureOpenPanelInset(panel)).toEqual({ left: 408 });
  });

  it("reports nothing without a panel", () => {
    expect(measureOpenPanelInset(null)).toEqual({});
  });
});
