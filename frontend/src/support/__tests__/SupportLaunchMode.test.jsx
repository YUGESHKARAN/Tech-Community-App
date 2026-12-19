import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import SupportChatGate from "../SupportChatGate";
import { SupportPanelProvider } from "../SupportPanelContext";
import SupportChatRoot from "../SupportChatRoot";
import SupportRoute from "../SupportRoute";
import SupportNavButton from "../components/SupportNavButton";
import { storeItem } from "../../utils/encode";
import { getConversation, listConversations } from "../api/conversationAdapter";
import { streamChat } from "../api/supportClient";

vi.mock("../../AuthContext", () => ({ useAuth: () => ({ isAuthenticated: true }) }));
vi.mock("../../utils/authToken", () => ({ getAuthToken: () => null }));
vi.mock("../api/supportClient", () => ({ streamChat: vi.fn(), deleteConversation: vi.fn() }));
vi.mock("../api/conversationAdapter", () => ({
  getConversation: vi.fn(),
  listConversations: vi.fn(),
}));

let desktop;
let reducedMotion;

const setMode = (mode, { url = "http://localhost:8001", roles = "" } = {}) => {
  vi.stubEnv("VITE_SUPPORT_MODE", mode);
  vi.stubEnv("VITE_SUPPORT_API_URL", url);
  vi.stubEnv("VITE_SUPPORT_LIVE_ROLES", roles);
};

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

const renderApp = (route = "/director") => render(
  <MemoryRouter initialEntries={[route]}>
    <SupportChatGate>
      <SupportPanelProvider>
        <Routes>
          <Route path="/home" element={<div><p>Home page</p><SupportNavButton /></div>} />
          <Route path="/director" element={<div><p>Director page</p><SupportNavButton /></div>} />
          <Route path="/support" element={<SupportRoute />} />
        </Routes>
        <SupportChatRoot />
        <Where />
      </SupportPanelProvider>
    </SupportChatGate>
  </MemoryRouter>,
);

beforeEach(() => {
  desktop = false;
  reducedMotion = false;
  vi.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  storeItem("role", "student");
  listConversations.mockResolvedValue({ items: [], nextCursor: null });
  window.matchMedia = (query) => ({
    matches: reducedMotion && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  });
  const getComputedStyle = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((element, ...args) =>
    element.classList?.contains("lg:block")
      ? { display: desktop ? "block" : "none" }
      : getComputedStyle(element, ...args));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.stubEnv("VITE_SUPPORT_MODE", "live");
  vi.stubEnv("VITE_SUPPORT_API_URL", "http://localhost:8001");
  vi.stubEnv("VITE_SUPPORT_LIVE_ROLES", "");
  document.body.style.overflow = "";
});

const expectNoChatActivity = (storageGet) => {
  expect(streamChat).not.toHaveBeenCalled();
  expect(listConversations).not.toHaveBeenCalled();
  expect(getConversation).not.toHaveBeenCalled();
  const sessionReads = storageGet.mock.contexts.filter((context) => context === window.sessionStorage);
  expect(sessionReads).toHaveLength(0);
};

describe("launch mode: off", () => {
  it("renders no icon, no panel and no fallback button", () => {
    setMode("off");
    const { container } = renderApp("/director");
    expect(screen.queryByRole("button", { name: /support/i })).not.toBeInTheDocument();
    expect(container.querySelector("#support-panel")).toBeNull();
  });

  it("redirects /support to /home", () => {
    setMode("off");
    renderApp("/support");
    expect(screen.getByText("Home page")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("/home");
  });

  it("does not use the chat provider's storage or API", () => {
    setMode("off");
    sessionStorage.setItem("support_conversation_id", "c-1");
    const storageGet = vi.spyOn(Storage.prototype, "getItem");
    renderApp("/director");
    expectNoChatActivity(storageGet);
  });
});

describe("launch mode: coming_soon", () => {
  beforeEach(() => setMode("coming_soon", { roles: "admin" }));

  it("shows the icon with a Soon dot and the coming-soon names", () => {
    renderApp("/home");
    const button = screen.getByRole("button", { name: "Support, coming soon" });
    expect(screen.getByTestId("support-soon-dot")).toBeInTheDocument();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Support (coming soon)");
    expect(button).toHaveAttribute("aria-controls", "support-panel");
  });

  it("opens the launch card in the panel container without chat controls or any chat activity", () => {
    sessionStorage.setItem("support_conversation_id", "c-1");
    const storageGet = vi.spyOn(Storage.prototype, "getItem");
    renderApp("/home");
    fireEvent.click(screen.getByRole("button", { name: "Support, coming soon" }));

    const panel = screen.getByRole("dialog", { name: "Support chat" });
    expect(panel).toHaveAttribute("aria-modal", "true");
    expect(panel).toHaveFocus();
    expect(screen.getByText("Launching soon")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "BytesBase Support is coming soon" })).toBeInTheDocument();
    expect(screen.getByText("Instant answers")).toBeInTheDocument();
    expect(screen.getByText("Built for your role")).toBeInTheDocument();
    expect(screen.getByText("Human help when needed")).toBeInTheDocument();
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText("Next")).toBeInTheDocument();
    expect(screen.getByText("Later")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /expand/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "History" })).not.toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Support views" })).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByText(/notify/i)).not.toBeInTheDocument();
    expectNoChatActivity(storageGet);
  });

  it("closes with Escape and returns focus to the icon", () => {
    renderApp("/home");
    const icon = screen.getByRole("button", { name: "Support, coming soon" });
    fireEvent.click(icon);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(icon).toHaveFocus();
  });

  it("closes with Got it and the close button", () => {
    renderApp("/home");
    const icon = screen.getByRole("button", { name: "Support, coming soon" });
    fireEvent.click(icon);
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(icon);
    fireEvent.click(screen.getByRole("button", { name: "Close support" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets keyboard users reach the card controls and keeps focus inside on mobile", () => {
    renderApp("/home");
    fireEvent.click(screen.getByRole("button", { name: "Support, coming soon" }));
    const gotIt = screen.getByRole("button", { name: "Got it" });
    gotIt.focus();
    fireEvent.keyDown(gotIt, { key: "Tab" });
    expect(screen.getByRole("button", { name: "Close support" })).toHaveFocus();
  });

  it("shows the same card on /support with a Close action that goes to /home", () => {
    renderApp("/support");
    expect(screen.getByRole("heading", { name: "BytesBase Support is coming soon" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /support/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByText("Home page")).toBeInTheDocument();
    expect(screen.getByTestId("where")).toHaveTextContent("/home");
  });

  it("shows the fallback button on /director that opens the card", () => {
    renderApp("/director");
    fireEvent.click(screen.getByRole("button", { name: "Open Support, coming soon" }));
    expect(screen.getByText("Launching soon")).toBeInTheDocument();
  });

  it("shows the real chat for a listed role", () => {
    storeItem("role", "Admin");
    renderApp("/home");
    fireEvent.click(screen.getByRole("button", { name: "Support" }));
    expect(screen.getByRole("button", { name: "Expand support workspace" })).toBeInTheDocument();
    expect(screen.queryByText("Launching soon")).not.toBeInTheDocument();
  });

  it("does not use the impersonated role to go live", () => {
    storeItem("role", "admin");
    storeItem("impersonation_meta", JSON.stringify({ tenantId: "t-1" }));
    storeItem("director_original_storage", JSON.stringify({ role: "super_director" }));
    renderApp("/home");
    expect(screen.getByRole("button", { name: "Support, coming soon" })).toBeInTheDocument();
  });

  it("uses the director's own role when it is listed", () => {
    setMode("coming_soon", { roles: "super_director" });
    storeItem("role", "admin");
    storeItem("impersonation_meta", JSON.stringify({ tenantId: "t-1" }));
    storeItem("director_original_storage", JSON.stringify({ role: "super_director" }));
    renderApp("/home");
    expect(screen.getByRole("button", { name: "Support" })).toBeInTheDocument();
  });

  it("switches off the glow and shimmer when the user prefers reduced motion", () => {
    reducedMotion = true;
    renderApp("/home");
    fireEvent.click(screen.getByRole("button", { name: "Support, coming soon" }));
    expect(screen.queryByTestId("support-glow")).not.toBeInTheDocument();
    expect(screen.queryByTestId("support-shimmer")).not.toBeInTheDocument();
  });

  it("shows the glow and shimmer otherwise", () => {
    renderApp("/home");
    fireEvent.click(screen.getByRole("button", { name: "Support, coming soon" }));
    expect(screen.getByTestId("support-glow")).toBeInTheDocument();
    expect(screen.getByTestId("support-shimmer")).toBeInTheDocument();
  });
});

describe("launch mode: live", () => {
  it("shows the chat", () => {
    setMode("live");
    renderApp("/home");
    fireEvent.click(screen.getByRole("button", { name: "Support" }));
    expect(screen.getByRole("button", { name: "Expand support workspace" })).toBeInTheDocument();
  });

  it("shows the real workspace on /support", () => {
    setMode("live");
    renderApp("/support");
    expect(screen.getByRole("button", { name: "Collapse to Support panel" })).toBeInTheDocument();
  });

  it("shows the launch card when the API URL is missing", () => {
    setMode("live", { url: "" });
    renderApp("/director");
    expect(screen.getByRole("button", { name: "Open Support, coming soon" })).toBeInTheDocument();
  });

  it("shows the live fallback button on /director", () => {
    setMode("live");
    renderApp("/director");
    expect(screen.getByRole("button", { name: "Open Support" })).toBeInTheDocument();
  });
});
