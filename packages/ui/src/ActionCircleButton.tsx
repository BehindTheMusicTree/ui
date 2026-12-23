"use client";

import { type ButtonHTMLAttributes, forwardRef, type ReactNode } from "react";
import { cn } from "./class-name";

// Inside a header action group (`data-action-circle-group`, set by DetailPanel) the cell is the touch target and the
// disk is the group's visible size, at every width and pointer, so Close and the other circles share one grid.
export const ACTION_DISK_CLASS =
  "flex h-10 w-10 items-center justify-center rounded-full bg-[var(--action-button-surface,var(--color-surface-muted))] transition-colors group-enabled:group-hover:bg-[var(--action-button-surface-active,var(--color-border))] group-focus-visible:ring-2 group-focus-visible:ring-[var(--color-focus-ring)]";
export const ACTION_DISK_COMPACT_CLASS =
  "max-md:h-[var(--action-button-disk,1.5rem)] max-md:w-[var(--action-button-disk,1.5rem)] [[data-sheet-viewport]_&]:h-[var(--action-button-disk,1.5rem)] [[data-sheet-viewport]_&]:w-[var(--action-button-disk,1.5rem)] [[data-action-circle-group]_&]:h-[var(--action-button-disk)] [[data-action-circle-group]_&]:w-[var(--action-button-disk)]";
export const ACTION_GLYPH_COMPACT_CLASS =
  "flex items-center justify-center max-md:scale-[.65] [[data-sheet-viewport]_&]:scale-[.65] [[data-action-circle-group]_&]:scale-[.65]";

const ACTION_CIRCLE_CELL_CLASS =
  "group flex items-center justify-center text-center text-xs text-[var(--action-button-fg,var(--color-text))] focus-visible:outline-none disabled:opacity-50 max-md:w-auto [@media(pointer:coarse)]:min-h-[var(--layout-touch-target)] [@media(pointer:coarse)]:min-w-[var(--layout-touch-target)] [[data-action-circle-group]_&]:h-[var(--layout-touch-target)] [[data-action-circle-group]_&]:w-[var(--layout-touch-target)]";

export interface ActionCircleButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "children"> {
  /** Rendered at action-icon size (h-5 w-5); the circle scales it below md, in a `data-sheet-viewport` host and inside a header action group. */
  icon: ReactNode;
  /** The circle has no visible text, so the name is required. */
  "aria-label": string;
}

export const ActionCircleButton = forwardRef<HTMLButtonElement, ActionCircleButtonProps>(
  ({ icon, className, type = "button", ...otherProps }, ref) => (
    <button ref={ref} type={type} className={cn(ACTION_CIRCLE_CELL_CLASS, className)} {...otherProps}>
      <span className={cn(ACTION_DISK_CLASS, ACTION_DISK_COMPACT_CLASS)}>
        <span className={ACTION_GLYPH_COMPACT_CLASS}>{icon}</span>
      </span>
    </button>
  ),
);
ActionCircleButton.displayName = "ActionCircleButton";
