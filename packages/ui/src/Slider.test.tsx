import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Slider, type SliderProps } from "./Slider";

type Overrides = Partial<Omit<SliderProps, "min" | "max" | "step" | "stops">> & { min?: number; max?: number; step?: number };

function mount(overrides: Overrides = {}) {
  const onChange = vi.fn();
  const onChangeEnd = vi.fn();
  function Controlled() {
    const [value, setValue] = useState(overrides.value ?? 20);
    return (
      <Slider
        min={0} max={100} step={2} label="Level" {...overrides} value={value}
        onChange={(next) => { onChange(next); setValue(next); }} onChangeEnd={onChangeEnd}
      />
    );
  }
  render(<Controlled />);
  return { slider: screen.getByRole("slider", { name: "Level" }), onChange, onChangeEnd };
}

function useTrackGeometry(slider: HTMLElement) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return this.classList.contains("size-4") ? new DOMRect() : new DOMRect(10, 0, 100, 4);
  });
  const capture = vi.fn();
  Object.defineProperty(slider, "setPointerCapture", { value: capture });
  return capture;
}

afterEach(() => vi.restoreAllMocks());

describe("Slider", () => {
  it("exposes the bounds, value and formatted label", () => {
    const { slider } = mount({ formatValue: (value) => `${value} units` });

    expect(slider).toHaveAttribute("aria-valuemin", "0");
    expect(slider).toHaveAttribute("aria-valuemax", "100");
    expect(slider).toHaveAttribute("aria-valuenow", "20");
    expect(slider).toHaveAttribute("aria-valuetext", "20 units");
    expect(screen.getByText("20 units")).toBeVisible();
  });

  it.each([
    ["ArrowRight", 22], ["ArrowUp", 22], ["ArrowLeft", 18], ["ArrowDown", 18],
    ["PageUp", 40], ["PageDown", 0], ["Home", 0], ["End", 100],
  ])("previews %s and commits on release", (key, value) => {
    const { slider, onChange, onChangeEnd } = mount();

    expect(fireEvent.keyDown(slider, { key })).toBe(false);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(value);
    expect(slider).toHaveAttribute("aria-valuenow", String(value));
    expect(onChangeEnd).not.toHaveBeenCalled();
    fireEvent.keyUp(slider, { key });
    expect(onChangeEnd).toHaveBeenCalledExactlyOnceWith(value);
  });

  it("clamps repeated keys and commits just once", () => {
    const { slider, onChange, onChangeEnd } = mount({ min: 1, max: 10, step: 4, value: 5 });

    for (let i = 0; i < 4; i++) fireEvent.keyDown(slider, { key: "ArrowRight", repeat: i > 0 });
    expect(onChange.mock.calls).toEqual([[9], [10]]);
    fireEvent.keyUp(slider, { key: "ArrowRight" });
    fireEvent.keyUp(slider, { key: "ArrowRight" });
    expect(onChangeEnd).toHaveBeenCalledExactlyOnceWith(10);

    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(onChange).toHaveBeenLastCalledWith(9);
  });

  it("keeps fractional steps aligned with min", () => {
    const { slider, onChange } = mount({ min: 0.1, max: 1, step: 0.1, value: 0.2 });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(0.3);
  });

  it("advances fractional steps far from zero", () => {
    const { slider, onChange } = mount({ min: 1900, max: 2000, step: 0.1, value: 1900.1 });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(1900.2);
  });

  it.each(["keyUp", "blur"] as const)("commits a parent replacement, not the stale preview, on %s", (ending) => {
    const onChangeEnd = vi.fn();
    const props = { min: 0, max: 100, label: "Level", onChange: vi.fn(), onChangeEnd };
    const { rerender } = render(<Slider {...props} value={20} />);
    const slider = screen.getByRole("slider");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    rerender(<Slider {...props} value={21} />);
    rerender(<Slider {...props} value={80} />);
    fireEvent[ending](slider, { key: "ArrowRight" });
    expect(onChangeEnd).toHaveBeenCalledExactlyOnceWith(80);
  });

  it("keeps the latest preview when the parent echoes an earlier one late", () => {
    const onChangeEnd = vi.fn();
    const props = { min: 0, max: 100, label: "Level", onChange: vi.fn(), onChangeEnd };
    const { rerender } = render(<Slider {...props} value={20} />);
    const slider = screen.getByRole("slider");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    fireEvent.keyDown(slider, { key: "ArrowRight", repeat: true });
    // The parent never applied the first preview, so the second is computed from it, not from `value`.
    rerender(<Slider {...props} value={21} />);
    fireEvent.keyUp(slider, { key: "ArrowRight" });
    expect(onChangeEnd).toHaveBeenCalledExactlyOnceWith(22);
  });

  describe("with stops", () => {
    const stops = [-4000, -500, 1, 1800, 1900, 1901];
    function mountStops(value: number) {
      const onChange = vi.fn();
      render(<Slider stops={stops} label="Level" value={value} onChange={onChange} marks={[{ value: 1, label: "one" }, { value: 1800 }, { value: 3000, label: "outside" }]} />);
      return { slider: screen.getByRole("slider"), onChange };
    }

    it("takes its bounds from the stops and spaces them evenly", () => {
      const { slider } = mountStops(1);
      expect(slider).toHaveAttribute("aria-valuemin", "-4000");
      expect(slider).toHaveAttribute("aria-valuemax", "1901");
      expect(slider.querySelector("[data-slider-mark='1']")).toHaveStyle({ left: "40%" });
      expect(slider.querySelector("[data-slider-mark='1800']")).toHaveStyle({ left: "60%" });
      expect(screen.getByText("one")).toBeVisible();
      expect(screen.queryByText("outside")).toBeNull();
    });

    it.each([
      [1, "ArrowRight", 1800], [1, "ArrowLeft", -500], [1900, "ArrowRight", 1901], [1, "PageUp", 1901],
      [1712, "ArrowRight", 1800], [1712, "ArrowLeft", 1],
    ])("moves from %i with %s to %i", (value, key, expected) => {
      const { slider, onChange } = mountStops(value);
      fireEvent.keyDown(slider, { key });
      expect(onChange).toHaveBeenCalledExactlyOnceWith(expected);
    });

    it("selects the stop nearest to the pointer on the track", () => {
      const { slider, onChange } = mountStops(1901);
      useTrackGeometry(slider);
      fireEvent.pointerDown(slider, { pointerId: 1, isPrimary: true, clientX: 10 + 58 });
      expect(onChange).toHaveBeenCalledExactlyOnceWith(1800);
    });

    it.each([[[]], [[1, 1]], [[2, 1]], [[1, NaN]]])("rejects invalid stops %j", (invalid) => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect(() => render(<Slider stops={invalid} label="Level" value={1} onChange={vi.fn()} />)).toThrow(RangeError);
    });
  });

  it("captures a drag, ignores other pointers and commits only on pointer up", () => {
    const { slider, onChange, onChangeEnd } = mount();
    const capture = useTrackGeometry(slider);
    const primary = { pointerId: 1, isPrimary: true };

    fireEvent.pointerDown(slider, { ...primary, clientX: 30 });
    fireEvent.pointerMove(slider, { pointerId: 2, clientX: 90 });
    fireEvent.pointerMove(slider, { ...primary, clientX: 55 });
    expect(capture).toHaveBeenCalledExactlyOnceWith(1);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(46);
    expect(onChangeEnd).not.toHaveBeenCalled();

    fireEvent.pointerUp(slider, { ...primary, clientX: 125 });
    fireEvent.lostPointerCapture(slider, primary);
    expect(onChange).toHaveBeenLastCalledWith(100);
    expect(onChangeEnd).toHaveBeenCalledExactlyOnceWith(100);
  });

  it("does not commit a cancelled drag and accepts the next pointer", () => {
    const { slider, onChangeEnd } = mount();
    useTrackGeometry(slider);
    const first = { pointerId: 1, isPrimary: true, clientX: 40 };
    fireEvent.pointerDown(slider, first);
    fireEvent.pointerCancel(slider, first);
    fireEvent.pointerUp(slider, first);
    expect(onChangeEnd).not.toHaveBeenCalled();

    const second = { pointerId: 2, isPrimary: true, clientX: 50 };
    fireEvent.pointerDown(slider, second);
    fireEvent.pointerUp(slider, second);
    expect(onChangeEnd).toHaveBeenCalledExactlyOnceWith(40);
  });
});
