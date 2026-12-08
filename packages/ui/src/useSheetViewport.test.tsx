import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SHEET_VIEWPORT_QUERY, useSheetViewport } from "./useSheetViewport";

let matches = false;
let listeners: Array<() => void> = [];

beforeEach(() => {
  matches = false;
  listeners = [];
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return matches;
    },
    media: query,
    addEventListener: (_type: string, listener: () => void) => listeners.push(listener),
    removeEventListener: (_type: string, listener: () => void) => {
      listeners = listeners.filter((l) => l !== listener);
    },
  }));
});

describe("useSheetViewport", () => {
  it("queries the bottom-sheet breakpoint", () => {
    expect(SHEET_VIEWPORT_QUERY).toBe("(max-width: 47.999rem)");
  });

  it("is false above the breakpoint", () => {
    const { result } = renderHook(() => useSheetViewport());
    expect(result.current).toBe(false);
  });

  it("is true below the breakpoint", () => {
    matches = true;
    const { result } = renderHook(() => useSheetViewport());
    expect(result.current).toBe(true);
  });

  it("follows the media query change events", () => {
    const { result } = renderHook(() => useSheetViewport());
    expect(result.current).toBe(false);

    matches = true;
    act(() => listeners.forEach((listener) => listener()));
    expect(result.current).toBe(true);

    matches = false;
    act(() => listeners.forEach((listener) => listener()));
    expect(result.current).toBe(false);
  });

  it("unsubscribes on unmount", () => {
    const { unmount } = renderHook(() => useSheetViewport());
    expect(listeners).toHaveLength(1);
    unmount();
    expect(listeners).toHaveLength(0);
  });
});
