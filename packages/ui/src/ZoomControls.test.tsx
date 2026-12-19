import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ZoomControls } from "./ZoomControls";

const handlers = () => ({ onZoomIn: vi.fn(), onZoomOut: vi.fn(), onFit: vi.fn() });

describe("ZoomControls", () => {
  it("renders zoom in, zoom out and fit by default", () => {
    render(<ZoomControls {...handlers()} />);
    expect(screen.getByRole("button", { name: "Zoom in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fit to frame" })).toBeInTheDocument();
  });

  it("omits zoom in and zoom out with fitOnly, keeps fit and leading content", () => {
    const { onFit } = handlers();
    render(<ZoomControls {...handlers()} fitOnly leading={<span>Leading</span>} onFit={onFit} />);
    expect(screen.queryByRole("button", { name: "Zoom in" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Zoom out" })).toBeNull();
    expect(screen.getByText("Leading")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fit to frame" }));
    expect(onFit).toHaveBeenCalledTimes(1);
  });
});
