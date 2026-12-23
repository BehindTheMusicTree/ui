"use client";

import { Children, type MouseEventHandler, type ReactNode } from "react";
import { ACTION_DISK_CLASS, ACTION_DISK_COMPACT_CLASS, ACTION_GLYPH_COMPACT_CLASS, ActionCircleButton } from "./ActionCircleButton";
import { cn } from "./class-name";
import { PANEL_LABEL_CLASS, PANEL_LABEL_CONTENT_GAP_CLASS } from "./panel-label";

export type ActionButtonProps = {
  icon: ReactNode;
  label: string;
  /** Secondary line under the label, e.g. a playable count. */
  caption?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  disabled?: boolean;
  title?: string;
  /** Below md or in a `data-sheet-viewport` host, a smaller circle and icon; the button keeps the touch target on coarse pointers. */
  compact?: boolean;
  /** Shows only the circle; `label` stays the accessible name unless `aria-label` overrides it. Needs `compact`. */
  iconOnly?: boolean;
  "aria-label"?: string;
};

export function ActionButton({ icon, label, caption, onClick, disabled, title, compact = false, iconOnly = false, "aria-label": ariaLabel }: ActionButtonProps) {
  if (iconOnly && compact) {
    return <ActionCircleButton icon={icon} aria-label={ariaLabel ?? label} title={title} disabled={disabled} onClick={onClick} />;
  }
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      aria-label={ariaLabel ?? (iconOnly ? label : undefined)}
      onClick={onClick}
      className={cn(
        "group flex flex-col items-center gap-1 text-center text-xs text-[var(--action-button-fg,var(--color-text))] focus-visible:outline-none disabled:opacity-50",
        compact && iconOnly && "max-md:w-auto justify-center [@media(pointer:coarse)]:min-h-[var(--layout-touch-target)] [@media(pointer:coarse)]:min-w-[var(--layout-touch-target)]",
        compact && !iconOnly && "w-16 max-md:w-14 [[data-sheet-viewport]_&]:w-14 [@media(pointer:coarse)]:min-h-[var(--layout-touch-target)] [@media(pointer:coarse)]:min-w-[var(--layout-touch-target)]",
        !compact && "w-16",
      )}
    >
      <span
        className={cn(
          ACTION_DISK_CLASS,
          compact && ACTION_DISK_COMPACT_CLASS,
        )}
      >
        {compact ? <span className={ACTION_GLYPH_COMPACT_CLASS}>{icon}</span> : icon}
      </span>
      {!iconOnly && label}
      {!iconOnly && caption !== undefined && <span className="text-[var(--color-text-muted)]">{caption}</span>}
    </button>
  );
}

const ACTION_ROW_CLASS = "flex flex-wrap items-start justify-center gap-1 px-3.5";

export type ActionBandProps = {
  children?: ReactNode;
  /** Buttons shown in a titled section below the main row. */
  section?: { title: string; label?: string; children: ReactNode };
  className?: string;
};

export function ActionBand({ children, section, className }: ActionBandProps) {
  const hasMain = Children.toArray(children).length > 0;
  const hasSection = section !== undefined && Children.toArray(section.children).length > 0;
  if (!hasMain && !hasSection) return null;
  return (
    <div className={`border-b border-[var(--color-border)]${className ? ` ${className}` : ""}`}>
      {hasMain && <div className={cn(ACTION_ROW_CLASS, "py-3")}>{children}</div>}
      {hasSection && section && (
        <section
          aria-label={section.label ?? section.title}
          className={`py-3${hasMain ? " border-t border-[var(--color-border)]" : ""}`}
        >
          <h3 className={cn("px-panel-x", PANEL_LABEL_CLASS)}>{section.title}</h3>
          <div className={cn(PANEL_LABEL_CONTENT_GAP_CLASS, ACTION_ROW_CLASS)}>{section.children}</div>
        </section>
      )}
    </div>
  );
}
