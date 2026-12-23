import { fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { ActionCircleButton } from "./ActionCircleButton";

describe("ActionCircleButton", () => {
  it("is named by its aria-label and forwards clicks, the ref and the class", () => {
    const onClick = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    render(<ActionCircleButton ref={ref} icon={<svg />} aria-label="Close" className="extra" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Close" });
    expect(button).toHaveClass("extra", "group");
    expect(ref.current).toBe(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is inert when disabled", () => {
    const onClick = vi.fn();
    render(<ActionCircleButton icon={<svg />} aria-label="Play" disabled onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Play" });
    expect(button).toBeDisabled();
    expect(button).toHaveClass("disabled:opacity-50");
  });

  it("draws the disk with the group surface and the hover and focus states of the action circles", () => {
    render(<ActionCircleButton icon={<svg />} aria-label="Close" />);
    const button = screen.getByRole("button", { name: "Close" });
    expect(button).toHaveClass("text-[var(--action-button-fg,var(--color-text))]");
    const disk = button.querySelector("span");
    expect(disk).toHaveClass(
      "h-10",
      "w-10",
      "bg-[var(--action-button-surface,var(--color-surface-muted))]",
      "group-enabled:group-hover:bg-[var(--action-button-surface-active,var(--color-border))]",
      "group-focus-visible:ring-2",
      "max-md:h-[var(--action-button-disk,1.5rem)]",
      "max-md:w-[var(--action-button-disk,1.5rem)]",
      "[[data-sheet-viewport]_&]:h-[var(--action-button-disk,1.5rem)]",
      "[[data-sheet-viewport]_&]:w-[var(--action-button-disk,1.5rem)]",
    );
    expect(disk?.firstElementChild).toHaveClass("max-md:scale-[.65]", "[[data-sheet-viewport]_&]:scale-[.65]");
    expect(disk?.firstElementChild?.firstElementChild?.tagName).toBe("svg");
  });

  it("takes the grouped geometry inside a header action group at every width and pointer", () => {
    render(<ActionCircleButton icon={<svg />} aria-label="Close" />);
    const button = screen.getByRole("button", { name: "Close" });
    expect(button).toHaveClass(
      "[[data-action-circle-group]_&]:h-[var(--layout-touch-target)]",
      "[[data-action-circle-group]_&]:w-[var(--layout-touch-target)]",
    );
    const disk = button.querySelector("span");
    expect(disk).toHaveClass("[[data-action-circle-group]_&]:h-[var(--action-button-disk)]", "[[data-action-circle-group]_&]:w-[var(--action-button-disk)]");
    expect(disk?.firstElementChild).toHaveClass("[[data-action-circle-group]_&]:scale-[.65]");
  });
});
