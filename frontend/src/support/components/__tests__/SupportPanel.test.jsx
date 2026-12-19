import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { SupportChatProvider } from "../../chat/SupportChatContext";
import { SupportPanelProvider } from "../../SupportPanelContext";
import SupportChatRoot from "../../SupportChatRoot";
import SupportNavButton from "../SupportNavButton";
import { streamChat } from "../../api/supportClient";
import { listConversations } from "../../api/conversationAdapter";

const auth = vi.hoisted(() => ({ authenticated: true }));

vi.mock("../../../AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: auth.authenticated }),
}));
vi.mock("../../../utils/authToken", () => ({ getAuthToken: () => null }));
vi.mock("../../api/supportClient", () => ({
  streamChat: vi.fn(),
  deleteConversation: vi.fn(),
}));
vi.mock("../../api/conversationAdapter", () => ({
  getConversation: vi.fn(),
  listConversations: vi.fn(),
}));

let desktop;

const Harness = () => (
  <SupportChatProvider>
    <SupportPanelProvider>
      <div data-testid="page">
        <SupportNavButton />
        <Link to="/another">Another page</Link>
        <Link to="/support">Workspace route</Link>
        <button type="button">Outside control</button>
      </div>
      <SupportChatRoot />
    </SupportPanelProvider>
  </SupportChatProvider>
);

const renderPanel = (route = "/home") => render(
  <MemoryRouter initialEntries={[route]}>
    <Harness />
  </MemoryRouter>,
);

beforeEach(() => {
  auth.authenticated = true;
  desktop = false;
  sessionStorage.clear();
  vi.clearAllMocks();
  listConversations.mockResolvedValue({ items: [], nextCursor: null });
  const getComputedStyle = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element, ...args) =>
    element.classList?.contains("lg:block")
      ? { display: desktop ? "block" : "none" }
      : getComputedStyle(element, ...args));
});

afterEach(() => {
  cleanup();
  document.body.style.overflow = "";
});

describe("support panel entry points", () => {
  it("toggles the panel and exposes its expanded state", () => {
    renderPanel();
    const button = screen.getByRole("button", { name: "Support" });
    expect(button).toHaveAccessibleName("Support");
    expect(button).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("dialog", { name: "Support chat" })).toHaveAttribute("id", button.getAttribute("aria-controls"));
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("uses a non-modal desktop overlay without changing the page layout", () => {
    desktop = true;
    renderPanel();
    const page = screen.getByTestId("page");
    const initialStyle = page.getAttribute("style");
    const trigger = screen.getByRole("button", { name: "Support" });
    fireEvent.click(trigger);
    const panel = screen.getByRole("complementary", { name: "Support chat" });
    expect(panel).toHaveFocus();
    expect(panel).not.toHaveAttribute("aria-modal");
    expect(document.body.style.overflow).toBe("");
    expect(page.getAttribute("style")).toBe(initialStyle);
    expect(panel).toHaveClass("lg:w-[420px]", "h-[calc(100dvh-var(--impersonation-banner-h,0px))]", "top-[var(--impersonation-banner-h,0px)]", "lg:top-[var(--impersonation-banner-h,0px)]", "z-[80]");
    screen.getByRole("button", { name: "Outside control" }).focus();
    expect(screen.getByRole("button", { name: "Outside control" })).toHaveFocus();
    expect(panel).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    expect(panel).toBeInTheDocument();
    panel.focus();
    fireEvent.keyDown(panel, { key: "Escape" });
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it.each([false, true])("keeps page scroll when closing the panel (desktop: %s)", (isDesktop) => {
    desktop = isDesktop;
    renderPanel();
    const scrollY = Object.getOwnPropertyDescriptor(window, "scrollY");
    Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 1200 });
    const originalFocus = HTMLElement.prototype.focus;
    const focus = vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (options) {
      if (!options?.preventScroll) window.scrollY = 0;
      originalFocus.call(this, options);
    });
    try {
      fireEvent.click(screen.getByRole("button", { name: "Support" }));
      const panel = screen.getByRole(isDesktop ? "complementary" : "dialog", { name: "Support chat" });
      expect(panel).toHaveClass("top-[var(--impersonation-banner-h,0px)]", "h-[calc(100dvh-var(--impersonation-banner-h,0px))]");
      fireEvent.click(screen.getByRole("button", { name: "Close support" }));
      expect(window.scrollY).toBe(1200);
      expect(screen.getByRole("button", { name: "Support" })).toHaveFocus();
    } finally {
      focus.mockRestore();
      Object.defineProperty(window, "scrollY", scrollY);
    }
  });

  it.each([false, true])("Escape cancels editing without closing the panel (desktop: %s)", async (isDesktop) => {
    desktop = isDesktop;
    streamChat.mockImplementationOnce(async ({ onEvent }) => {
      onEvent({ type: "token", data: '{"text":"Answer"}' });
      onEvent({ type: "done", data: "{}" });
    });
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Support" }));
    const composer = screen.getByRole("textbox", { name: "Message Support" });
    fireEvent.change(composer, { target: { value: "Question" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit message" })).toBeEnabled());
    fireEvent.change(composer, { target: { value: "Unsent draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    const editor = screen.getByRole("textbox", { name: "Edit message text" });
    fireEvent.change(editor, { target: { value: "Changed question" } });
    fireEvent.keyDown(editor, { key: "Escape" });
    expect(composer).toHaveValue("Unsent draft");
    expect(screen.getByText("Question", { selector: "article p" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel edit" })).not.toBeInTheDocument();
    expect(screen.getByRole(isDesktop ? "complementary" : "dialog", { name: "Support chat" })).toBeInTheDocument();
  });

  it("opens a mobile modal, traps focus, restores scroll and returns focus on close", () => {
    document.body.style.overflow = "auto";
    renderPanel();
    const button = screen.getByRole("button", { name: "Support" });
    button.focus();
    fireEvent.click(button);
    const panel = screen.getByRole("dialog", { name: "Support chat" });
    expect(panel).toHaveAttribute("aria-modal", "true");
    expect(panel).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
    screen.getByRole("button", { name: "Outside control" }).focus();
    expect(panel).toHaveFocus();
    fireEvent.keyDown(panel, { key: "Tab", shiftKey: true });
    const first = within(panel).getByRole("button", { name: "Expand support workspace" });
    const last = within(panel).getByRole("textbox", { name: "Message Support" });
    expect(last).toHaveFocus();
    fireEvent.keyDown(last, { key: "Tab" });
    expect(first).toHaveFocus();
    fireEvent.click(within(panel).getByRole("button", { name: "Close support" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("auto");
    expect(button).toHaveFocus();
  });

  it("closes a mobile panel on Escape and returns focus", () => {
    renderPanel();
    const button = screen.getByRole("button", { name: "Support" });
    fireEvent.click(button);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("keeps the panel open across route changes", () => {
    desktop = true;
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Support" }));
    fireEvent.click(screen.getByRole("link", { name: "Another page" }));
    expect(screen.getByRole("complementary", { name: "Support chat" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Support" })).toHaveAttribute("aria-expanded", "true");
  });

  it("returns focus to the current navbar button if navigation replaced the opener", () => {
    desktop = true;
    render(
      <MemoryRouter initialEntries={["/home"]}>
        <SupportChatProvider>
          <SupportPanelProvider>
            <Routes>
              <Route path="/home" element={<div><SupportNavButton /><Link to="/another">Another page</Link></div>} />
              <Route path="/another" element={<section><SupportNavButton /></section>} />
            </Routes>
            <SupportChatRoot />
          </SupportPanelProvider>
        </SupportChatProvider>
      </MemoryRouter>,
    );
    const original = screen.getByRole("button", { name: "Support" });
    fireEvent.click(original);
    fireEvent.click(screen.getByRole("link", { name: "Another page" }));
    const current = screen.getByRole("button", { name: "Support" });
    expect(current).not.toBe(original);
    fireEvent.click(screen.getByRole("button", { name: "Close support" }));
    expect(current).toHaveFocus();
  });

  it("suppresses the panel on the workspace route and restores it on return", () => {
    desktop = true;
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Support" }));
    fireEvent.click(screen.getByRole("link", { name: "Workspace route" }));
    expect(screen.queryByRole("button", { name: "Support" })).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Another page" }));
    expect(screen.getByRole("complementary", { name: "Support chat" })).toBeInTheDocument();
  });

  it("switches modality and scroll locking when the navbar breakpoint changes", () => {
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Support" }));
    expect(document.body.style.overflow).toBe("hidden");
    desktop = true;
    fireEvent.resize(window);
    expect(screen.getByRole("complementary", { name: "Support chat" })).not.toHaveAttribute("aria-modal");
    expect(document.body.style.overflow).toBe("");
    desktop = false;
    fireEvent.resize(window);
    expect(screen.getByRole("dialog", { name: "Support chat" })).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("does not abort an active answer when the panel closes", async () => {
    let request;
    let finish;
    streamChat.mockImplementation((args) => {
      request = args;
      return new Promise((resolve) => {
        finish = () => {
          args.onEvent({ type: "token", data: '{"text":"Answer after closing"}' });
          args.onEvent({ type: "done", data: "{}" });
          resolve();
        };
      });
    });
    renderPanel();
    const button = screen.getByRole("button", { name: "Support" });
    fireEvent.click(button);
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), { target: { value: "Question" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(request).toBeDefined());
    fireEvent.click(screen.getByRole("button", { name: "Close support" }));
    expect(request.signal.aborted).toBe(false);
    finish();
    fireEvent.click(button);
    expect(await screen.findByText("Answer after closing")).toBeInTheDocument();
    expect(request.signal.aborted).toBe(false);
  });

  it.each(["/director", "/director/team"])("shows the fallback only while closed on %s", (route) => {
    renderPanel(route);
    const fallback = screen.getByRole("button", { name: "Open Support" });
    expect(fallback).toHaveClass("z-[70]");
    fireEvent.click(fallback);
    expect(fallback).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Close support" }));
    expect(fallback).toBeVisible();
    expect(fallback).toHaveFocus();
  });

  it.each(["/", "/register", "/changePassword", "/support", "/home"])("does not show the fallback on %s", (route) => {
    renderPanel(route);
    expect(screen.queryByRole("button", { name: "Open Support" })).not.toBeInTheDocument();
  });

  it("does not render a navbar icon or panel on the workspace route", () => {
    renderPanel("/support");
    expect(screen.queryByRole("button", { name: "Support" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });

  it("renders no support entry points or panel when unauthenticated", () => {
    auth.authenticated = false;
    renderPanel("/director");
    expect(screen.queryByRole("button", { name: "Support" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open Support" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
  });

  it("closes on logout and does not reopen on a later login", () => {
    const view = renderPanel();
    fireEvent.click(screen.getByRole("button", { name: "Support" }));
    auth.authenticated = false;
    view.rerender(<MemoryRouter initialEntries={["/home"]}><Harness /></MemoryRouter>);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    auth.authenticated = true;
    view.rerender(<MemoryRouter initialEntries={["/home"]}><Harness /></MemoryRouter>);
    expect(screen.getByRole("button", { name: "Support" })).toHaveAttribute("aria-expanded", "false");
  });
});
