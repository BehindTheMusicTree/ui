"use client";

import { useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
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

// `pending` holds previews the parent has not echoed back yet, so a lagging echo is not mistaken for a replacement.
type Gesture = { value: number; pending: number[] } & (
  | { pointerId: number; grab?: { offset: number; startX: number } }
  | { keys: Set<string> }
);

export function Slider({ min, max, step = 1, value, onChange, onChangeEnd, label, formatValue = String, className }: SliderProps) {
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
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

  useLayoutEffect(() => {
    const active = gesture.current;
    if (!active) return;
    const echoed = active.pending.indexOf(current);
    if (echoed >= 0) active.pending.splice(0, echoed + 1);
    else {
      active.value = current;
      active.pending = [];
    }
  }, [current]);

  function update(active: Gesture, next: number) {
    if (active.value === next) return;
    active.value = next;
    active.pending.push(next);
    onChange(next);
  }

  function finish(active: Gesture) {
    gesture.current = null;
    onChangeEnd?.(active.value);
  }

  function updateFromPointer(event: PointerEvent<HTMLDivElement>, active: Gesture) {
    if (!("pointerId" in active)) return;
    if (active.grab && event.clientX === active.grab.startX) return;
    const rect = track.current!.getBoundingClientRect();
    if (rect.width <= 0) return;
    const clientX = event.clientX - (active.grab?.offset ?? 0);
    const target = min + clamp((clientX - rect.left) / rect.width, 0, 1) * range;
    const index = Math.floor(stable((target - min) / step));
    const below = valueAt(index);
    const above = valueAt(index + 1);
    update(active, target - below < above - target ? below : above);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || gesture.current) return;
    const rect = thumb.current!.getBoundingClientRect();
    const onThumb = rect.width > 0 && event.clientX >= rect.left && event.clientX <= rect.right;
    const grab = onThumb ? { offset: event.clientX - (rect.left + rect.width / 2), startX: event.clientX } : undefined;
    const active: Gesture = { pointerId: event.pointerId, value: current, pending: [], grab };
    // A mouse press focuses natively, but a touch drag does not.
    if (event.pointerType !== "mouse") event.currentTarget.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = active;
    updateFromPointer(event, active);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current;
    if (!active || !("pointerId" in active) || active.pointerId !== event.pointerId) return;
    // Once the pointer has moved, returning to the press position is a drag like any other.
    if (active.grab && event.clientX !== active.grab.startX) active.grab.startX = NaN;
    updateFromPointer(event, active);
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
    if (!active) gesture.current = active = { keys: new Set<string>(), value: current, pending: [] };
    active.keys.add(event.key);

    if (delta === undefined) {
      update(active, event.key === "Home" ? min : max);
      return;
    }
    const raw = (active.value - min) / step;
    const nearest = Math.round(raw);
    const index = active.value === max ? lastStep : valueAt(nearest) === stable(active.value) ? nearest : raw;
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
            <div ref={thumb} className="size-4 rounded-full border border-[var(--color-surface)] bg-[var(--color-primary)]" />
            <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded bg-[var(--color-surface)] px-1 text-xs tabular-nums text-[var(--color-text)]">
              {text}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
