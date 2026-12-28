"use client";

import { Fragment, ReactNode, useState } from "react";
import { MdHome } from "react-icons/md";
import { breadcrumbCardPaddingClassName } from "./breadcrumb-card";
import { cn } from "./class-name";
import { floatingControlCardClassName } from "./floating-control";

export interface BreadcrumbItem {
  id: string;
  label: ReactNode;
}

export interface BreadcrumbProps {
  /** The root crumb, drawn as an icon; `label` is its accessible name (e.g. "All genres").
   * `icon` is decorative (`aria-hidden`) and sized by the caller; it defaults to a house. */
  home: { label: string; onSelect: () => void; icon?: ReactNode };
  /** The trail below home, root first; the last item is the current location. */
  items: readonly BreadcrumbItem[];
  /** Called with the id of a clicked ancestor (any item but the last). */
  onSelect: (id: string) => void;
  /** Makes the current item a button (e.g. to reopen its details); plain text otherwise. */
  onSelectCurrent?: () => void;
  /** Beyond this many ancestors, the middle of the trail collapses into a "…" button. */
  maxVisibleAncestors?: number;
  /** Ancestors nearest the current item that stay visible while collapsed. */
  ancestorsKeptWhenCollapsed?: number;
  className?: string;
}

const crumbClassName = "shrink-0 cursor-pointer border-none bg-transparent p-0 hover:underline";

/** A canvas location trail: home, the ancestors, then the current item, in a floating card.
 * Unpositioned: the caller places it over its canvas through `className`, narrowing `max-w-full`
 * when the card must leave room for other controls. */
export function Breadcrumb({
  home,
  items,
  onSelect,
  onSelectCurrent,
  maxVisibleAncestors = 3,
  ancestorsKeptWhenCollapsed = 2,
  className,
}: BreadcrumbProps) {
  const current = items[items.length - 1] as BreadcrumbItem | undefined;
  const ancestors = items.slice(0, -1);
  const [expanded, setExpanded] = useState(false);
  // Moving to another item (or back to an earlier one) collapses the trail again.
  const [expandedFor, setExpandedFor] = useState(current?.id);
  if (expandedFor !== current?.id) {
    setExpandedFor(current?.id);
    setExpanded(false);
  }
  const collapsed = !expanded && ancestors.length > maxVisibleAncestors;
  const visibleAncestors = collapsed ? ancestors.slice(-ancestorsKeptWhenCollapsed) : ancestors;
  const separator = <span aria-hidden="true">›</span>;

  return (
    <nav
      aria-label="Breadcrumb"
      className={cn(
        floatingControlCardClassName,
        breadcrumbCardPaddingClassName,
        "pointer-events-auto box-border flex max-w-full items-center gap-1 overflow-hidden whitespace-nowrap text-xs text-[var(--color-text-muted)]",
        className,
      )}
    >
      <button
        type="button"
        aria-label={home.label}
        title={home.label}
        onClick={home.onSelect}
        className={cn(crumbClassName, "flex items-center")}
      >
        {home.icon ?? <MdHome aria-hidden="true" size={14} />}
      </button>
      {current && separator}
      {collapsed && (
        <>
          <button
            type="button"
            aria-label="Show full path"
            aria-expanded={false}
            onClick={() => setExpanded(true)}
            className={crumbClassName}
          >
            …
          </button>
          {separator}
        </>
      )}
      {visibleAncestors.map((ancestor) => (
        <Fragment key={ancestor.id}>
          <button type="button" onClick={() => onSelect(ancestor.id)} className={crumbClassName}>
            {ancestor.label}
          </button>
          {separator}
        </Fragment>
      ))}
      {current &&
        (onSelectCurrent ? (
          <button
            type="button"
            aria-current="page"
            onClick={onSelectCurrent}
            className={cn(crumbClassName, "truncate font-semibold text-[var(--color-text)]")}
          >
            {current.label}
          </button>
        ) : (
          <span aria-current="page" className="truncate font-semibold text-[var(--color-text)]">
            {current.label}
          </span>
        ))}
    </nav>
  );
}
