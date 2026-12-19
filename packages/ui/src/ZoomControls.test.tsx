import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ZoomControls } from "./ZoomControls";

const handlers = () => ({ onZoomIn: vi.fn(), onZoomOut: vi.fn(), onFit: vi.fn() });

describe("ZoomControls", () => {
  it("renders and wires zoom in, zoom out and fit by default", () => {
    const h = handlers();
    render(<ZoomControls {...h} />);
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    fireEvent.click(screen.getByRole("button", { name: "Fit to frame" }));
    expect(h.onZoomIn).toHaveBeenCalledTimes(1);
    expect(h.onZoomOut).toHaveBeenCalledTimes(1);
    expect(h.onFit).toHaveBeenCalledTimes(1);
  });

  it("disables zoom in and zoom out when they cannot zoom further", () => {
    render(<ZoomControls {...handlers()} canZoomIn={false} canZoomOut={false} />);
    expect(screen.getByRole("button", { name: "Zoom in" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Zoom out" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Fit to frame" })).toBeEnabled();
  });

  it("omits zoom in and zoom out with fitOnly, keeps fit and leading content", () => {
    const h = handlers();
    render(<ZoomControls {...h} fitOnly leading={<span>Leading</span>} />);
    expect(screen.queryByRole("button", { name: "Zoom in" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Zoom out" })).toBeNull();
    expect(screen.getByText("Leading")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fit to frame" }));
    expect(h.onFit).toHaveBeenCalledTimes(1);
  });
});
