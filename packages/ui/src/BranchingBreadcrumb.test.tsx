import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BranchingBreadcrumb, type BreadcrumbRoute } from "./BranchingBreadcrumb";

const routes: BreadcrumbRoute[] = [
  { occurrenceId: "one", items: [
    { key: "origin", id: "origin-one", label: "Origin" },
    { key: "a", id: "a", label: "Parent A" },
    { key: "shared", id: "shared-one", label: "Shared" },
    { key: "current", id: "one", label: "Current" },
  ] },
  { occurrenceId: "two", items: [
    { key: "origin", id: "origin-two", label: "Origin" },
    { key: "b", id: "b", label: "Parent B" },
    { key: "shared", id: "shared-two", label: "Shared" },
    { key: "current", id: "two", label: "Current" },
  ] },
];

const button = (name: string) => screen.getByRole("button", { name });

function setup(width: number) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  const props = { home: { label: "Home", onSelect: vi.fn() }, routes, onSelect: vi.fn(), onSelectCurrent: vi.fn() };
  return { ...render(<BranchingBreadcrumb {...props} activeOccurrenceId="two" />), props };
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("BranchingBreadcrumb", () => {
  it("shares common nodes and preserves occurrence-specific actions", () => {
    const { props } = setup(600);
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
    expect(screen.getAllByText("Origin")).toHaveLength(1);
    expect(screen.getAllByText("Shared")).toHaveLength(1);
    expect(button("Current")).toHaveAttribute("aria-current", "page");
    for (const [label, target] of [["Origin", "origin-two"], ["Parent A", "a"], ["Parent B", "b"], ["Shared", "shared-two"]]) {
      fireEvent.click(button(label));
      expect(props.onSelect).toHaveBeenLastCalledWith(target);
    }
    fireEvent.click(button("Home"));
    expect(props.home.onSelect).toHaveBeenCalledOnce();
    fireEvent.click(button("Current"));
    expect(props.onSelectCurrent).toHaveBeenCalledOnce();
  });

  it("draws the caller's home icon instead of the house", () => {
    const home = { label: "Home", onSelect: vi.fn(), icon: <svg data-testid="home-icon" aria-hidden="true" /> };
    render(<BranchingBreadcrumb home={home} routes={routes} activeOccurrenceId="two" onSelect={vi.fn()} />);

    expect(button("Home").querySelectorAll("svg")).toHaveLength(1);
    expect(button("Home")).toContainElement(screen.getByTestId("home-icon"));
    fireEvent.click(button("Home"));
    expect(home.onSelect).toHaveBeenCalledOnce();
  });

  it("reveals the alternative at the compact fork without losing disclosure focus", () => {
    const { props, rerender } = setup(375);
    const disclosure = button("Alternative paths");
    expect(disclosure).toHaveAccessibleDescription("Origin");
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    expect(button("Parent B")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Parent A" })).not.toBeInTheDocument();
    disclosure.focus();
    fireEvent.click(disclosure);
    expect(disclosure).toHaveFocus();
    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByText("Current")).toHaveLength(1);
    fireEvent.click(button("Parent A"));
    expect(props.onSelect).toHaveBeenCalledWith("a");
    fireEvent.click(disclosure);
    expect(screen.queryByRole("button", { name: "Parent A" })).not.toBeInTheDocument();
    fireEvent.click(disclosure);
    rerender(<BranchingBreadcrumb {...props} activeOccurrenceId="one" onSelectCurrent={undefined} />);
    expect(button("Alternative paths")).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Parent B" })).not.toBeInTheDocument();
    expect(button("Parent A")).toBeVisible();
    expect(screen.getByText("Current")).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("button", { name: "Current" })).not.toBeInTheDocument();
  });
});
