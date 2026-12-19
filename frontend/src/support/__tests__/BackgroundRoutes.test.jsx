import { useEffect, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Link, MemoryRouter, Route, UNSAFE_NavigationContext as NavigationContext, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useContext } from "react";
import { SupportChatProvider } from "../chat/SupportChatContext";
import { SupportPanelProvider } from "../SupportPanelContext";
import SupportChatRoot from "../SupportChatRoot";
import SupportNavButton from "../components/SupportNavButton";
import BackgroundRoutes from "../BackgroundRoutes";
import ScrollTop from "../../components/ScrollTop";
import ScrollToHash from "../../utils/ScrollToHash";
import SupportWorkspace from "../SupportWorkspace";
import { getConversation, listConversations } from "../api/conversationAdapter";
import { streamChat } from "../api/supportClient";

vi.mock("../../AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));
vi.mock("../../utils/encode", () => ({ getItem: () => "student" }));
vi.mock("../../utils/authToken", () => ({ getAuthToken: () => null }));
vi.mock("../api/supportClient", () => ({ streamChat: vi.fn(), deleteConversation: vi.fn() }));
vi.mock("../api/conversationAdapter", () => ({
  getConversation: vi.fn(),
  listConversations: vi.fn(),
}));

const counters = { mounts: 0, fetches: 0 };
let desktop;

function FakePage() {
  const [count, setCount] = useState(0);
  const [params] = useSearchParams();
  const location = useLocation();
  useEffect(() => {
    counters.mounts += 1;
    counters.fetches += 1;
  }, []);
  return (
    <div>
      <button type="button" onClick={() => setCount((value) => value + 1)}>
        Count {count}
      </button>
      <p data-testid="page-path">{location.pathname}</p>
      <p data-testid="page-tab">{params.get("tab") || "none"}</p>
      <SupportNavButton />
    </div>
  );
}

function Other() {
  return <p>Other page</p>;
}

function HistoryProbe() {
  const navigate = useNavigate();
  const { navigator } = useContext(NavigationContext);
  return (
    <>
      <button type="button" onClick={() => navigate(-1)}>Back</button>
      <span data-testid="history-length">{navigator.constructor.name}</span>
      <Link to="/support">Direct support</Link>
    </>
  );
}

const renderApp = (initial = ["/home?tab=files"]) => render(
  <MemoryRouter initialEntries={initial}>
    <ScrollTop />
    <ScrollToHash />
    <SupportChatProvider>
      <SupportPanelProvider>
        <BackgroundRoutes>
          <Route path="/home" element={<FakePage />} />
          <Route path="/other" element={<Other />} />
          <Route path="/support" element={<SupportWorkspace />} />
        </BackgroundRoutes>
        <SupportChatRoot />
        <HistoryProbe />
      </SupportPanelProvider>
    </SupportChatProvider>
  </MemoryRouter>,
);

const expand = () => {
  fireEvent.click(screen.getByRole("button", { name: "Support" }));
  fireEvent.click(screen.getByRole("button", { name: "Expand support workspace" }));
};

beforeEach(() => {
  counters.mounts = 0;
  counters.fetches = 0;
  desktop = false;
  sessionStorage.clear();
  vi.clearAllMocks();
  listConversations.mockResolvedValue({ items: [], nextCursor: null });
  getConversation.mockResolvedValue({ conversationId: "c1", messages: [] });
  window.scrollTo = vi.fn();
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

describe("support workspace overlay", () => {
  it("keeps an inline edit and composer draft across expansion, and Escape cancels only the edit", async () => {
    streamChat.mockImplementationOnce(async ({ onEvent }) => {
      onEvent({ type: "token", data: '{"text":"Answer"}' });
      onEvent({ type: "done", data: "{}" });
    });
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Support" }));
    const composer = screen.getByRole("textbox", { name: "Message Support" });
    fireEvent.change(composer, { target: { value: "Question" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit message" })).toBeEnabled());
    fireEvent.change(composer, { target: { value: "Composer draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Edit message text" }), { target: { value: "Inline draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Expand support workspace" }));
    const editor = screen.getByRole("textbox", { name: "Edit message text" });
    expect(editor).toHaveValue("Inline draft");
    expect(screen.getByRole("textbox", { name: "Message Support" })).toHaveValue("Composer draft");
    fireEvent.keyDown(editor, { key: "Escape" });
    expect(screen.queryByRole("textbox", { name: "Edit message text" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Support workspace" })).toBeInTheDocument();
    expect(screen.getByText("Question")).toBeInTheDocument();
  });

  it("keeps the page behind mounted, with its state and URL, on Expand", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Count 0" }));
    expand();
    expect(screen.getByRole("dialog", { name: "Support workspace" })).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("button", { name: "Count 1" })).toBeInTheDocument();
    expect(counters.mounts).toBe(1);
    // The page keeps seeing its own location and search params.
    expect(screen.getByTestId("page-path")).toHaveTextContent("/home");
    expect(screen.getByTestId("page-tab")).toHaveTextContent("files");
    expect(screen.queryByText("Page-less workspace route")).not.toBeInTheDocument();
  });

  it("Collapse removes the overlay, reopens the panel and keeps the page mounted", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Count 0" }));
    expand();
    fireEvent.click(screen.getByRole("button", { name: "Collapse to Support panel" }));
    expect(screen.queryByRole("dialog", { name: "Support workspace" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Support chat" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Count 1" })).toBeInTheDocument();
    expect(counters.mounts).toBe(1);
  });

  it("history Back removes the overlay and the panel reappears", () => {
    renderApp();
    expand();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.queryByRole("dialog", { name: "Support workspace" })).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Support chat" })).toBeInTheDocument();
    expect(counters.mounts).toBe(1);
  });

  it("Escape collapses the overlay", () => {
    renderApp();
    expand();
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Support workspace" })).not.toBeInTheDocument();
    expect(counters.mounts).toBe(1);
  });

  it("does not reset the page scroll on Expand or Collapse", () => {
    renderApp();
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
    expand();
    fireEvent.click(screen.getByRole("button", { name: "Collapse to Support panel" }));
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])("preserves page scroll when the workspace collapses (desktop: %s)", (isDesktop) => {
    desktop = isDesktop;
    renderApp();
    const scrollY = Object.getOwnPropertyDescriptor(window, "scrollY");
    Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 1200 });
    const originalFocus = HTMLElement.prototype.focus;
    const focus = vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (options) {
      if (!options?.preventScroll) window.scrollY = 0;
      originalFocus.call(this, options);
    });
    const scrollIntoView = vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(() => {
      window.scrollY = 0;
    });
    try {
      expand();
      expect(screen.getByRole("dialog", { name: "Support workspace" })).toHaveClass(
        "top-[var(--impersonation-banner-h,0px)]",
        "h-[calc(100dvh-var(--impersonation-banner-h,0px))]",
      );
      fireEvent.click(screen.getByRole("button", { name: "Collapse to Support panel" }));
      expect(window.scrollY).toBe(1200);
      expect(window.scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollIntoView).not.toHaveBeenCalled();
    } finally {
      focus.mockRestore();
      scrollIntoView.mockRestore();
      Object.defineProperty(window, "scrollY", scrollY);
    }
  });

  it("still scrolls to top on a real page change", () => {
    renderApp(["/home"]);
    fireEvent.click(screen.getByRole("link", { name: "Direct support" }));
    expect(window.scrollTo).toHaveBeenCalledTimes(2);
  });

  it("locks page scroll while open and restores it", () => {
    document.body.style.overflow = "auto";
    renderApp();
    expand();
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.click(screen.getByRole("button", { name: "Collapse to Support panel" }));
    // The mobile panel takes over the lock; closing it restores the original value.
    fireEvent.click(screen.getByRole("button", { name: "Close support" }));
    expect(document.body.style.overflow).toBe("auto");
  });

  it("traps focus inside the overlay", () => {
    renderApp();
    expand();
    const overlay = screen.getByRole("dialog", { name: "Support workspace" });
    expect(overlay).toHaveFocus();
    screen.getByRole("button", { name: "Count 0" }).focus();
    expect(overlay).toHaveFocus();
  });

  it("renders the page-less workspace on a direct visit and Collapse goes to returnTo", () => {
    renderApp([{ pathname: "/support", state: { returnTo: "/other" } }]);
    expect(screen.queryByRole("dialog", { name: "Support workspace" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "support ~ bytesbase" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Collapse to Support panel" }));
    expect(screen.getByText("Other page")).toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Support chat" })).toBeInTheDocument();
  });

  it("Collapse on a direct visit without returnTo goes to /home", () => {
    renderApp(["/support"]);
    fireEvent.click(screen.getByRole("button", { name: "Collapse to Support panel" }));
    expect(screen.getByTestId("page-path")).toHaveTextContent("/home");
  });
});
