import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SupportChatProvider } from "./SupportChatContext";
import MessageList from "../components/MessageList";
import SupportComposer from "../components/SupportComposer";
import SupportChatRoot from "../SupportChatRoot";
import SupportWorkspace from "../SupportWorkspace";
import { useSupportChat } from "./SupportChatContext";
import { streamChat } from "../api/supportClient";
import { getConversation, listConversations } from "../api/conversationAdapter";

vi.mock("../../AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));

vi.mock("../../utils/authToken", () => ({
  getAuthToken: () => null,
}));

vi.mock("../api/supportClient", () => ({
  streamChat: vi.fn(),
  deleteConversation: vi.fn(),
}));

vi.mock("../api/conversationAdapter", () => ({
  getConversation: vi.fn(),
  listConversations: vi.fn(),
}));

const ChatHarness = () => (
  <>
    <MessageList />
    <SupportComposer />
  </>
);

const NewChatHarness = () => {
  const { newChat } = useSupportChat();
  return (
    <>
      <ChatHarness />
      <button onClick={newChat}>New chat</button>
    </>
  );
};

const renderInProvider = (ui) =>
  render(
    <MemoryRouter>
      <SupportChatProvider>{ui}</SupportChatProvider>
    </MemoryRouter>,
  );

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
  vi.stubGlobal("crypto", {
    ...window.crypto,
    randomUUID: vi.fn(() => `id-${Math.random()}`),
  });
  listConversations.mockResolvedValue({ items: [], nextCursor: null });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("support chat state", () => {
  it("sends a starter question as a regular message", async () => {
    streamChat.mockImplementation(async ({ onEvent }) => {
      onEvent({ type: "conversation", data: '{"conversation_id":"c-1"}' });
      onEvent({ type: "token", data: '{"text":"Answer"}' });
      onEvent({ type: "done", data: "{}" });
    });

    renderInProvider(<MessageList />);
    fireEvent.click(screen.getByRole("button", { name: "Who can create an event?" }));

    await waitFor(() => expect(streamChat).toHaveBeenCalledOnce());
    expect(streamChat.mock.calls[0][0].message).toBe("Who can create an event?");
    expect(streamChat.mock.calls[0][0].idempotencyKey).toBeTruthy();
    expect(await screen.findByText("Answer")).toBeInTheDocument();
    expect(sessionStorage.getItem("support_conversation_id")).toBe("c-1");
  });

  it("keeps and marks partial text when Stop aborts the stream", async () => {
    streamChat.mockImplementation(({ onEvent, signal }) => {
      onEvent({ type: "conversation", data: '{"conversation_id":"c-2"}' });
      onEvent({ type: "token", data: '{"text":"Partial answer"}' });
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    });

    renderInProvider(<ChatHarness />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "A question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    fireEvent.click(await screen.findByRole("button", { name: "Stop response" }));

    expect(await screen.findByText("Partial answer")).toBeInTheDocument();
    expect(screen.getByText("Stopped")).toBeInTheDocument();
  });

  it("removes the tool status when an error event fails the answer", async () => {
    let sendError;
    streamChat.mockImplementation(({ onEvent }) => new Promise((resolve) => {
      onEvent({ type: "tool_status", data: '{"name":"kb_search","status":"started"}' });
      sendError = () => {
        onEvent({ type: "error", data: '{"code":"internal","message":"The answer failed."}' });
        resolve();
      };
    }));

    renderInProvider(<ChatHarness />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "A question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("Searching documentation")).toBeInTheDocument();
    sendError();
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side. Try again, or ask for a person.");
    expect(screen.queryByText("Searching documentation")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("keeps partial answer text when an error event fails the answer", async () => {
    streamChat.mockImplementation(async ({ onEvent }) => {
      onEvent({ type: "token", data: '{"text":"Partial answer"}' });
      onEvent({ type: "error", data: '{"code":"internal","message":"The answer failed."}' });
    });
    renderInProvider(<ChatHarness />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "A question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong on our side. Try again, or ask for a person.");
    expect(screen.getByText("Partial answer")).toBeInTheDocument();
  });

  it("reconnects by loading the current conversation instead of resending", async () => {
    streamChat.mockImplementation(async ({ onEvent }) => {
      onEvent({ type: "conversation", data: '{"conversation_id":"c-3"}' });
      onEvent({ type: "token", data: '{"text":"Partial"}' });
      throw new Error("network dropped");
    });
    getConversation.mockResolvedValue({
      conversationId: "c-3",
      messages: [
        { id: "m1", role: "user", text: "Question", createdAt: "now" },
        { id: "m2", role: "assistant", text: "Restored answer", createdAt: "now" },
      ],
    });

    renderInProvider(<ChatHarness />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "Question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reconnect" }));

    expect(await screen.findByText("Restored answer")).toBeInTheDocument();
    expect(getConversation).toHaveBeenCalledWith("c-3");
    expect(streamChat).toHaveBeenCalledOnce();
  });

  it("clears the active conversation when New chat is chosen", async () => {
    streamChat.mockImplementation(async ({ onEvent }) => {
      onEvent({ type: "conversation", data: '{"conversation_id":"c-4"}' });
      onEvent({ type: "token", data: '{"text":"Answer"}' });
      onEvent({ type: "done", data: "{}" });
    });

    renderInProvider(<NewChatHarness />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "Question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByText("Answer");
    fireEvent.click(screen.getByRole("button", { name: "New chat" }));

    expect(sessionStorage.getItem("support_conversation_id")).toBeNull();
    expect(screen.queryByText("Answer")).not.toBeInTheDocument();
  });

  it("keeps the active conversation when expanding and collapsing", async () => {
    sessionStorage.setItem("support_conversation_id", "c-5");
    getConversation.mockResolvedValue({
      conversationId: "c-5",
      messages: [
        { id: "m1", role: "user", text: "Question", createdAt: "now" },
        { id: "m2", role: "assistant", text: "Same answer", createdAt: "now" },
      ],
    });

    render(
      <MemoryRouter initialEntries={["/home"]}>
        <SupportChatProvider>
          <SupportChatRoot />
          <Routes>
            <Route path="/home" element={<p>Home</p>} />
            <Route path="/support" element={<SupportWorkspace />} />
          </Routes>
        </SupportChatProvider>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Open Support" }));
    fireEvent.click(screen.getByRole("button", { name: "Expand support workspace" }));
    expect(await screen.findByRole("button", { name: "Collapse to Support panel" })).toBeInTheDocument();
    expect(screen.getByText("Same answer")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Collapse to Support panel" }));
    expect(await screen.findByRole("button", { name: "Close Support" })).toBeInTheDocument();
    expect(screen.getByText("Same answer")).toBeInTheDocument();
    expect(getConversation).toHaveBeenCalledOnce();
  });

  it("keeps the composer text on a concurrent send conflict", async () => {
    streamChat.mockRejectedValue({ status: 409 });
    renderInProvider(<ChatHarness />);
    expect(screen.queryByText("Enter to send")).not.toBeInTheDocument();
    expect(screen.queryByText("Shift+Enter for newline")).not.toBeInTheDocument();
    const composer = screen.getByRole("textbox", { name: "Message Support" });
    fireEvent.change(composer, { target: { value: "Keep my question" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("A reply is already in progress in this conversation.")).toBeInTheDocument();
    await waitFor(() => expect(composer).toHaveValue("Keep my question"));
    expect(streamChat).toHaveBeenCalledOnce();
  });

  it("shows a chat session error for a 401 without suggesting a reconnect", async () => {
    sessionStorage.setItem("support_conversation_id", "c-401");
    getConversation.mockResolvedValue({ conversationId: "c-401", messages: [] });
    streamChat.mockRejectedValue({ status: 401, code: "internal" });
    renderInProvider(<ChatHarness />);
    await screen.findByText("How can I help?");
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "Hello" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("Your chat session is invalid. Please try again later.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reconnect" })).not.toBeInTheDocument();
    expect(sessionStorage.getItem("support_conversation_id")).toBe("c-401");
  });
});
