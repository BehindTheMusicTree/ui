import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PanelSection } from "./PanelSection";

describe("PanelSection", () => {
  it("toggles on click without leaving focus on its title", async () => {
    const user = userEvent.setup();
    render(<PanelSection title="Family">content</PanelSection>);
    const title = screen.getByRole("button", { name: "Family" });
    await user.click(title);
    expect(title.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).not.toBe(title);
  });

  it("stays reachable and operable from the keyboard", async () => {
    const user = userEvent.setup();
    render(<PanelSection title="Family">content</PanelSection>);
    const title = screen.getByRole("button", { name: "Family" });
    await user.tab();
    expect(document.activeElement).toBe(title);
    await user.keyboard("{Enter}");
    expect(title.getAttribute("aria-expanded")).toBe("false");
  });

  it("blurs a field inside the section before collapsing it", async () => {
    const user = userEvent.setup();
    const onBlur = vi.fn();
    render(
      <PanelSection title="Summary">
        <textarea aria-label="Text" onBlur={onBlur} />
      </PanelSection>,
    );
    await user.click(screen.getByRole("textbox"));
    await user.click(screen.getByRole("button", { name: "Summary" }));
    expect(onBlur).toHaveBeenCalledOnce();
  });
});
