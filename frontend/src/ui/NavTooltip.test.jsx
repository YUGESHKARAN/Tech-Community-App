import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import NavTooltip from "./NavTooltip";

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
    expect(tooltip).toHaveClass("hidden", "lg:group-hover:block", "lg:group-focus-within:block", "absolute", "right-0", "z-[49]");
  });
});
