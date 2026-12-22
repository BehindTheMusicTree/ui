import { act, cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSheetLayout } from "./useSheetLayout";

function Probe() {
  const ref = useRef<HTMLDivElement>(null);
  const sheet = useSheetLayout(ref);
  return <div ref={ref}>{sheet ? "sheet" : "panel"}</div>;
}

describe("useSheetLayout", () => {
  let matches = false;
  const listeners = new Set<() => void>();

  beforeEach(() => {
    matches = false;
    listeners.clear();
    vi.stubGlobal("matchMedia", () => ({
      get matches() {
        return matches;
      },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }));
  });

  afterEach(() => {
    cleanup();
    document.body.removeAttribute("data-sheet-viewport");
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("follows the media query", () => {
    render(<Probe />);
    expect(screen.getByText("panel")).toBeInTheDocument();
    act(() => {
      matches = true;
      listeners.forEach((listener) => listener());
    });
    expect(screen.getByText("sheet")).toBeInTheDocument();
  });

  it("follows the host attribute being added and removed, without the parent rendering again", async () => {
    render(<Probe />);
    await act(async () => document.body.setAttribute("data-sheet-viewport", ""));
    expect(screen.getByText("sheet")).toBeInTheDocument();
    await act(async () => document.body.removeAttribute("data-sheet-viewport"));
    expect(screen.getByText("panel")).toBeInTheDocument();
  });

  it("stops listening when unmounted", () => {
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    const { unmount } = render(<Probe />);
    expect(listeners.size).toBe(1);
    unmount();
    expect(listeners.size).toBe(0);
    expect(disconnect).toHaveBeenCalled();
  });
});
