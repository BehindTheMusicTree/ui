"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "./class-name";
import { floatingControlHeightClassName } from "./floating-control";

export type SliderProps = {
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  onChangeEnd?: (value: number) => void;
  label: string;
  formatValue?: (value: number) => string;
  className?: string;
};

const KEY_STEPS = new Map([
  ["ArrowLeft", -1], ["ArrowDown", -1], ["ArrowRight", 1], ["ArrowUp", 1],
  ["PageDown", -10], ["PageUp", 10],
]);

const stable = (number: number) => Number(number.toPrecision(15));
const clamp = (number: number, min: number, max: number) => Math.min(max, Math.max(min, number));

type Gesture = { value: number } & ({ pointerId: number } | { keys: Set<string> });

export function Slider({ min, max, step = 1, value, onChange, onChangeEnd, label, formatValue = String, className }: SliderProps) {
  const track = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const range = max - min;
  if (!Number.isFinite(range) || range < 0 || !Number.isFinite(step) || step <= 0 || !Number.isFinite(value)) {
    throw new RangeError("Slider requires finite bounds and value, min <= max, and a positive step");
  }
  const current = clamp(value, min, max);
  const lastStep = Math.ceil(stable(range / step));
  const valueAt = (index: number) => index <= 0 ? min : index >= lastStep ? max : clamp(stable(min + index * step), min, max);
  const position = range === 0 ? 0 : (current - min) / range * 100;
  const text = formatValue(current);

  function update(active: Gesture, next: number) {
    if (active.value === next) return;
    active.value = next;
    onChange(next);
  }

  function finish(active: Gesture) {
    gesture.current = null;
    onChangeEnd?.(active.value);
  }

  function updateFromPointer(event: PointerEvent<HTMLDivElement>, active: Gesture) {
    const rect = track.current!.getBoundingClientRect();
    if (rect.width <= 0) return;
    const target = min + clamp((event.clientX - rect.left) / rect.width, 0, 1) * range;
    const index = Math.floor(stable((target - min) / step));
    const below = valueAt(index);
    const above = valueAt(index + 1);
    update(active, target - below < above - target ? below : above);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return;
    const active = { pointerId: event.pointerId, value: current };
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = active;
    updateFromPointer(event, active);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (active && "pointerId" in active && active.pointerId === event.pointerId) updateFromPointer(event, active);
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (!active || !("pointerId" in active) || active.pointerId !== event.pointerId) return;
    updateFromPointer(event, active);
    finish(active);
  }

  function cancelPointer(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (active && "pointerId" in active && active.pointerId === event.pointerId) gesture.current = null;
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const delta = KEY_STEPS.get(event.key);
    if (delta === undefined && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    let active = gesture.current;
    if (active && "pointerId" in active) return;
    if (!active) gesture.current = active = { keys: new Set<string>(), value: current };
    active.keys.add(event.key);

    if (delta === undefined) {
      update(active, event.key === "Home" ? min : max);
      return;
    }
    const index = active.value === max ? lastStep : stable((active.value - min) / step);
    update(active, valueAt((delta > 0 ? Math.floor(index) : Math.ceil(index)) + delta));
  }

  function onKeyUp(event: KeyboardEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (!active || !("keys" in active) || !active.keys.delete(event.key)) return;
    if (active.keys.size === 0) finish(active);
  }

  return (
    <div className={cn("grid min-w-0 pt-6", className)}>
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={current}
        aria-valuetext={text}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancelPointer}
        onLostPointerCapture={cancelPointer}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={() => {
          const active = gesture.current;
          if (active && "keys" in active) finish(active);
        }}
        className={cn(
          "relative flex touch-none select-none items-center rounded-md px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-focus-ring)]",
          floatingControlHeightClassName,
        )}
      >
        <div ref={track} aria-hidden="true" className="pointer-events-none relative h-1 w-full rounded-full bg-[var(--color-text-muted)]">
          <div className="absolute inset-y-0 left-0 rounded-full bg-[var(--color-primary)]" style={{ width: `${position}%` }} />
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${position}%` }}>
            <div className="size-4 rounded-full border border-[var(--color-surface)] bg-[var(--color-primary)]" />
            <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded bg-[var(--color-surface)] px-1 text-xs tabular-nums text-[var(--color-text)]">
              {text}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
