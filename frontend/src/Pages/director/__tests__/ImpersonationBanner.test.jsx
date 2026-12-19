import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import ImpersonationBanner from "../ImpersonationBanner";

const impersonation = vi.hoisted(() => ({ isActive: true }));

vi.mock("../../../hooks/director/Useimpersonation", () => ({
  default: () => ({ ...impersonation, meta: { tenantName: "University" }, timeLeft: 600, exit: vi.fn() }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty("--impersonation-banner-h");
});

describe("impersonation banner height", () => {
  it("publishes its measured height, updates on resize, and clears on deactivation or unmount", () => {
    impersonation.isActive = true;
    let height = 47;
    let onResize;
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback) { onResize = callback; }
      observe(element) { observe(element); }
      disconnect() { disconnect(); }
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ height }));
    const { rerender, unmount } = render(<ImpersonationBanner />);
    const banner = screen.getByText("University").closest(".fixed");
    expect(observe).toHaveBeenCalledWith(banner);
    expect(document.documentElement.style.getPropertyValue("--impersonation-banner-h")).toBe("47px");
    height = 72;
    act(() => onResize());
    expect(document.documentElement.style.getPropertyValue("--impersonation-banner-h")).toBe("72px");
    impersonation.isActive = false;
    rerender(<ImpersonationBanner />);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(document.documentElement.style.getPropertyValue("--impersonation-banner-h")).toBe("");
    impersonation.isActive = true;
    rerender(<ImpersonationBanner />);
    expect(document.documentElement.style.getPropertyValue("--impersonation-banner-h")).toBe("72px");
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(2);
    expect(document.documentElement.style.getPropertyValue("--impersonation-banner-h")).toBe("");
  });
});
