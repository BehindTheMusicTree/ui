import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ActionBand, ActionButton } from "./ActionBand";
import { FieldList } from "./FieldList";
import { PANEL_LABEL_CLASS, PANEL_LABEL_CONTENT_GAP_CLASS } from "./panel-label";
import { PanelSection } from "./PanelSection";

describe("ActionBand", () => {
  it("renders nothing without content", () => {
    const { container } = render(<ActionBand />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when every child is filtered out", () => {
    const { container } = render(<ActionBand>{[null, false]}</ActionBand>);
    expect(container).toBeEmptyDOMElement();
  });

  it("fires an enabled button and shows its caption", () => {
    const onClick = vi.fn();
    render(
      <ActionBand>
        <ActionButton icon={<svg />} label="Play" caption="12" onClick={onClick} />
      </ActionBand>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Play/ }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByText("12")).toBeInTheDocument();
  });

  it("keeps the desktop button size unless compact is set", () => {
    render(
      <ActionBand>
        <ActionButton icon={<svg />} label="Play" />
        <ActionButton icon={<svg />} label="Share" compact />
      </ActionBand>,
    );
    const plain = screen.getByRole("button", { name: "Play" });
    expect(plain).toHaveClass("w-16");
    expect(plain).not.toHaveClass("max-md:w-14", "[[data-sheet-viewport]_&]:w-14");
    expect(plain.querySelector("span")).toHaveClass("h-10", "w-10");
    expect(plain.querySelector("span")).not.toHaveClass("max-md:h-6", "[[data-sheet-viewport]_&]:h-[var(--action-button-disk,1.5rem)]");
    expect(plain.querySelector("span")?.firstElementChild?.tagName).toBe("svg");
  });

  it("shrinks a compact button below md and in a sheet-viewport host, and keeps it at the touch target on coarse pointers", () => {
    render(
      <ActionBand>
        <ActionButton icon={<svg />} label="Share" compact />
      </ActionBand>,
    );
    const button = screen.getByRole("button", { name: "Share" });
    expect(button).toHaveClass("max-md:w-14", "[@media(pointer:coarse)]:min-h-[var(--layout-touch-target)]", "[@media(pointer:coarse)]:min-w-[var(--layout-touch-target)]");
    const circle = button.querySelector("span");
    expect(circle).toHaveClass("h-10", "w-10", "max-md:h-[var(--action-button-disk,1.5rem)]", "max-md:w-[var(--action-button-disk,1.5rem)]");
    expect(circle?.firstElementChild).toHaveClass("max-md:scale-[.65]");
    expect(circle?.firstElementChild?.firstElementChild?.tagName).toBe("svg");
    expect(button).toHaveClass("[[data-sheet-viewport]_&]:w-14");
    expect(circle).toHaveClass("[[data-sheet-viewport]_&]:h-[var(--action-button-disk,1.5rem)]", "[[data-sheet-viewport]_&]:w-[var(--action-button-disk,1.5rem)]");
    expect(circle?.firstElementChild).toHaveClass("[[data-sheet-viewport]_&]:scale-[.65]");
  });

  it("renders an icon-only compact button as the bare circle, named by its aria-label, with no visible label and no reserved text width", () => {
    render(
      <ActionBand>
        <ActionButton icon={<svg />} label="Share Rock" compact iconOnly caption="3" />
      </ActionBand>,
    );
    const button = screen.getByRole("button", { name: "Share Rock" });
    expect(button).toHaveTextContent("");
    expect(button).toHaveClass("max-md:w-auto", "[@media(pointer:coarse)]:min-w-[var(--layout-touch-target)]");
    expect(button).not.toHaveClass("max-md:w-14");
    expect(button.querySelector("span")).toHaveClass("max-md:h-[var(--action-button-disk,1.5rem)]", "max-md:w-[var(--action-button-disk,1.5rem)]");
  });

  it("keeps a disabled button visible and inert", () => {
    const onClick = vi.fn();
    render(
      <ActionBand>
        <ActionButton icon={<svg />} label="Play" caption="0" disabled title="No playable song" onClick={onClick} />
      </ActionBand>,
    );
    const button = screen.getByRole("button", { name: /Play/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "No playable song");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders a titled section", () => {
    render(
      <ActionBand section={{ title: "Admin", label: "Admin actions", children: <ActionButton icon={<svg />} label="Add" /> }} />,
    );
    expect(screen.getByRole("region", { name: "Admin actions" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Admin" })).toBeInTheDocument();
  });

  it("centers the buttons of the main row and of the section", () => {
    render(
      <ActionBand section={{ title: "Admin", children: <ActionButton icon={<svg />} label="Add" /> }}>
        <ActionButton icon={<svg />} label="Play" />
      </ActionBand>,
    );
    expect(screen.getByRole("button", { name: "Play" }).parentElement).toHaveClass("justify-center");
    expect(screen.getByRole("button", { name: "Add" }).parentElement).toHaveClass("justify-center");
  });

  it("styles its section title like panel section titles and field labels", () => {
    render(
      <>
        <ActionBand section={{ title: "Admin", children: <ActionButton icon={<svg />} label="Add" /> }} />
        <PanelSection title="Summary">Text</PanelSection>
        <FieldList items={[{ label: "Links", value: "x" }]} />
      </>,
    );
    const labels = [screen.getByRole("heading", { name: "Admin" }), screen.getByRole("button", { name: "Summary" }), screen.getByText("Links")];
    for (const label of labels) expect(label).toHaveClass(...PANEL_LABEL_CLASS.split(" "));

    const contents = [
      screen.getByRole("heading", { name: "Admin" }).nextElementSibling,
      screen.getByText("Text"),
      screen.getByText("Links").nextElementSibling,
    ];
    for (const content of contents) expect(content).toHaveClass(PANEL_LABEL_CONTENT_GAP_CLASS);
  });
});
