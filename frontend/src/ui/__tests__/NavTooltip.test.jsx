import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import NavTooltip from "../NavTooltip";

afterEach(cleanup);

describe("navbar tooltip", () => {
  it.each(["Support", "Notifications", "Announcements"])("renders %s with desktop-only hover and focus classes", (label) => {
    render(
      <button type="button" aria-label={label} className="group relative">
        <NavTooltip>{label}</NavTooltip>
      </button>,
    );
    expect(screen.getByRole("button", { name: label })).toHaveAccessibleName(label);
    const tooltip = screen.getByRole("tooltip", { hidden: true });
    expect(tooltip).toHaveTextContent(label);
    expect(tooltip).toHaveClass("hidden", "lg:group-hover:block", "lg:group-focus-visible:block", "absolute", "right-0", "z-[49]");
    expect(tooltip).not.toHaveClass("lg:group-focus-within:block");
  });

  it.each(["Support", "Notifications", "Announcements"])("dismisses %s on pointer activation until leave or keyboard use", (label) => {
    render(
      <button type="button" aria-label={label} className="group relative">
        <NavTooltip>{label}</NavTooltip>
      </button>,
    );
    const trigger = screen.getByRole("button", { name: label });
    const tooltip = screen.getByRole("tooltip", { hidden: true });
    fireEvent.pointerDown(trigger);
    fireEvent.click(trigger);
    expect(tooltip).not.toHaveClass("lg:group-hover:block", "lg:group-focus-visible:block");
    fireEvent.pointerLeave(trigger);
    expect(tooltip).toHaveClass("lg:group-hover:block", "lg:group-focus-visible:block");
    fireEvent.pointerDown(trigger);
    fireEvent.keyDown(document, { key: "Tab" });
    expect(tooltip).toHaveClass("lg:group-focus-visible:block");
  });
});
