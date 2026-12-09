import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect, useRef } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SupportChatProvider } from "./SupportChatContext";
import MessageList from "../components/MessageList";
import SupportComposer from "../components/SupportComposer";
import SupportChatRoot from "../SupportChatRoot";
import { SupportPanelProvider } from "../SupportPanelContext";
import SupportNavButton from "../components/SupportNavButton";
import SupportWorkspace from "../SupportWorkspace";
import { useSupportChat } from "./SupportChatContext";
import { fetchConversation, streamChat } from "../api/supportClient";
import { getConversation, listConversations } from "../api/conversationAdapter";
import { getAuthToken } from "../../utils/authToken";
import { SupportApiError } from "../api/supportErrors";

vi.mock("../../AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));

vi.mock("../../utils/authToken", () => ({
  getAuthToken: vi.fn(() => null),
}));

vi.mock("../api/supportClient", () => ({
  streamChat: vi.fn(),
  deleteConversation: vi.fn(),
  fetchConversation: vi.fn(),
  fetchConversationPage: vi.fn(),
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

const ReopenChatHarness = () => {
  const { openConversation } = useSupportChat();
  return (
    <>
      <ChatHarness />
      <button onClick={() => openConversation("c-live")}>Reopen chat</button>
    </>
  );
};

const CallbackEffectHarness = () => {
  const { openConversation, newChat } = useSupportChat();
  const initialCallbacks = useRef({ openConversation, newChat });
  useEffect(() => {
    if (initialCallbacks.current.openConversation !== openConversation || initialCallbacks.current.newChat !== newChat) {
      void openConversation("c-turn");
    }
  }, [openConversation, newChat]);
  return <ChatHarness />;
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
  getAuthToken.mockReturnValue(null);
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
  it.each([
    ["student", [
      "how long does the signup code last?",
      "who's allowed to create an event?",
      "how do i bookmark a post to read later?",
    ]],
    ["coordinator", [
      "how long is the registration code good for?",
      "who can set up a new event?",
      "where do i find posts i've saved?",
      "can i make an announcement for my community?",
    ]],
    ["admin", [
      "how do i see analytics?",
      "what can i do in the Control Panel?",
    ]],
    ...["director", "super_director", "readonly_director"].map((role) => [role, [
      "how long does tenant impersonation stay active?",
      "what can i check in the Director console?",
    ]]),
    ...["unknown", "__proto__"].map((role) => [role, [
      "how long does the signup code last?",
      "who's allowed to create an event?",
      "how do i bookmark a post to read later?",
    ]]),
  ])("shows exactly the starter questions for %s", (role, questions) => {
    getAuthToken.mockReturnValue(`header.${btoa(JSON.stringify({ role }))}.signature`);
    renderInProvider(<MessageList />);
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(questions);
    expect(screen.queryByText("Examples to be confirmed against published documents.")).not.toBeInTheDocument();
  });

  it("sends a starter question as a regular message", async () => {
    streamChat.mockImplementation(async ({ onEvent }) => {
      onEvent({ type: "conversation", data: '{"conversation_id":"c-1"}' });
      onEvent({ type: "token", data: '{"text":"Answer"}' });
      onEvent({ type: "done", data: "{}" });
    });

    renderInProvider(<MessageList />);
    fireEvent.click(screen.getByRole("button", { name: "who's allowed to create an event?" }));

    await waitFor(() => expect(streamChat).toHaveBeenCalledOnce());
    expect(streamChat.mock.calls[0][0].message).toBe("who's allowed to create an event?");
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

  const stoppedStream = ({ onEvent, signal }) => {
    onEvent({ type: "conversation", data: '{"conversation_id":"c-turn"}' });
    onEvent({ type: "token", data: '{"text":"Original partial"}' });
    return new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
    });
  };
  const failedStream = async ({ onEvent }) => {
    onEvent({ type: "conversation", data: '{"conversation_id":"c-turn"}' });
    onEvent({ type: "token", data: '{"text":"Original partial"}' });
    onEvent({ type: "error", data: '{"code":"internal","message":"Failed"}' });
  };
  const completedStream = async ({ onEvent }) => {
    onEvent({ type: "conversation", data: '{"conversation_id":"c-turn"}' });
    onEvent({ type: "token", data: '{"text":"New answer"}' });
    onEvent({ type: "done", data: "{}" });
  };
  const sendQuestion = (text) => {
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), { target: { value: text } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  };
  const stopQuestion = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Stop response" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Regenerate" })).toBeEnabled());
  };

  it("does not reload a stopped turn when editing starts or ends", async () => {
    sessionStorage.setItem("support_conversation_id", "c-turn");
    getConversation.mockResolvedValueOnce({ conversationId: "c-turn", messages: [] });
    streamChat.mockImplementationOnce(stoppedStream);
    renderInProvider(<CallbackEffectHarness />);
    await waitFor(() => expect(getConversation).toHaveBeenCalledTimes(1));
    await screen.findByText("How can I help?");
    sendQuestion("Original question");
    await stopQuestion();
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    expect(getConversation).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Original question", { selector: "article p" })).toBeInTheDocument();
    expect(screen.getByText("Original partial")).toBeInTheDocument();
    expect(screen.getByText("Stopped")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Cancel edit" }));
    expect(getConversation).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Stopped")).toBeInTheDocument();
  });

  it("regenerates a stopped turn in the same conversation with a fresh key", async () => {
    streamChat.mockImplementationOnce(stoppedStream).mockImplementationOnce(completedStream);
    renderInProvider(<ChatHarness />);
    sendQuestion("Original question");
    await stopQuestion();
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    expect(await screen.findByText("New answer")).toBeInTheDocument();
    const [original, regenerated] = streamChat.mock.calls.map(([request]) => request);
    expect(regenerated.message).toBe(original.message);
    expect(regenerated.conversationId).toBe("c-turn");
    expect(regenerated.idempotencyKey).not.toBe(original.idempotencyKey);
    expect(screen.getAllByText("Original question")).toHaveLength(1);
    expect(screen.queryByText("Original partial")).not.toBeInTheDocument();
    expect(screen.queryByText("Stopped")).not.toBeInTheDocument();
  });

  it.each(["stopped", "failed"])("editing a %s turn replaces it with the edited question", async (state) => {
    streamChat.mockImplementationOnce(state === "stopped" ? stoppedStream : failedStream)
      .mockImplementationOnce(completedStream);
    renderInProvider(<ChatHarness />);
    sendQuestion("Original question");
    if (state === "stopped") await stopQuestion();
    else await waitFor(() => expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    const composer = screen.getByRole("textbox", { name: "Message Support" });
    expect(composer).toHaveFocus();
    expect(composer).toHaveValue("Original question");
    sendQuestion("Edited question");
    expect(await screen.findByText("New answer")).toBeInTheDocument();
    expect(screen.getAllByText("Edited question")).toHaveLength(1);
    expect(screen.queryByText("Original question")).not.toBeInTheDocument();
    expect(screen.queryByText("Original partial")).not.toBeInTheDocument();
    expect(streamChat.mock.calls[1][0]).toMatchObject({ message: "Edited question", conversationId: "c-turn" });
    expect(streamChat.mock.calls[1][0].idempotencyKey).not.toBe(streamChat.mock.calls[0][0].idempotencyKey);
  });

  it("editing a completed turn adds a new turn and hides actions on older turns", async () => {
    streamChat.mockImplementationOnce(completedStream).mockImplementationOnce(async ({ onEvent }) => {
      onEvent({ type: "token", data: '{"text":"Second answer"}' });
      onEvent({ type: "done", data: "{}" });
    });
    renderInProvider(<ChatHarness />);
    sendQuestion("First question");
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit message" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    sendQuestion("Second question");
    expect(await screen.findByText("Second answer")).toBeInTheDocument();
    expect(screen.getByText("First question")).toBeInTheDocument();
    expect(screen.getByText("New answer")).toBeInTheDocument();
    expect(screen.getByText("Second question")).toBeInTheDocument();
    expect(within(screen.getByText("First question").closest("article")).queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Edit message" })).toHaveLength(1);
  });

  it("disables last-turn controls while regenerating", async () => {
    let finish;
    streamChat.mockImplementationOnce(stoppedStream).mockImplementationOnce(({ onEvent }) => new Promise((resolve) => {
      finish = () => {
        onEvent({ type: "token", data: '{"text":"New answer"}' });
        onEvent({ type: "done", data: "{}" });
        resolve();
      };
    }));
    renderInProvider(<ChatHarness />);
    sendQuestion("Original question");
    await stopQuestion();
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    expect(screen.getByRole("button", { name: "Edit message" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Regenerate" })).not.toBeInTheDocument();
    finish();
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit message" })).toBeEnabled());
  });

  it("disables Retry and Edit while a failed stream is still active", async () => {
    let finish;
    streamChat.mockImplementationOnce(({ onEvent }) => new Promise((resolve) => {
      onEvent({ type: "error", data: '{"code":"internal","message":"Failed"}' });
      finish = resolve;
    }));
    renderInProvider(<ChatHarness />);
    sendQuestion("Original question");
    expect(await screen.findByRole("button", { name: "Retry" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Edit message" })).toBeDisabled();
    finish();
    await waitFor(() => expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled());
  });

  it.each([
    ["regenerate", false], ["edit", false], ["regenerate", true], ["edit", true],
  ])("restores a stopped turn when %s gets a 409 (after token: %s)", async (action, afterToken) => {
    streamChat.mockImplementationOnce(stoppedStream).mockImplementationOnce(async ({ onEvent }) => {
      if (afterToken) onEvent({ type: "token", data: '{"text":"Replacement partial"}' });
      throw { status: 409 };
    });
    renderInProvider(<ChatHarness />);
    sendQuestion("Original question");
    await stopQuestion();
    if (action === "regenerate") fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    else {
      fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
      sendQuestion("Edited question");
    }
    expect(await screen.findByText("This conversation is responding. Try again when it finishes.")).toBeInTheDocument();
    expect(screen.getByText("Original question")).toBeInTheDocument();
    expect(screen.getByText("Original partial")).toBeInTheDocument();
    expect(screen.queryByText("Replacement partial")).not.toBeInTheDocument();
    expect(screen.getByText("Stopped")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Regenerate" })).toBeEnabled();
    expect(screen.queryByText("Edited question", { selector: "article p" })).not.toBeInTheDocument();
  });

  it.each(["http", "event", "network", "truncated"])("restores a failed turn and edited text when an edit fails before an answer (%s)", async (kind) => {
    streamChat.mockImplementationOnce(failedStream);
    if (kind === "event") streamChat.mockImplementationOnce(async ({ onEvent }) => {
      onEvent({ type: "tool_status", data: '{"name":"kb_search","status":"started"}' });
      onEvent({ type: "error", data: '{"code":"internal","message":"Failed again"}' });
    });
    else if (kind === "truncated") streamChat.mockResolvedValueOnce();
    else streamChat.mockRejectedValueOnce(kind === "http" ? { status: 500 } : new Error("Network error"));
    renderInProvider(<ChatHarness />);
    sendQuestion("Original question");
    await waitFor(() => expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    sendQuestion("Edited question");
    await waitFor(() => expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled());
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Message Support" })).toHaveValue("Edited question"));
    expect(screen.getByText("Original question")).toBeInTheDocument();
    expect(screen.getByText("Original partial")).toBeInTheDocument();
    expect(screen.queryByText("Edited question", { selector: "article p" })).not.toBeInTheDocument();
    expect(screen.queryByText("Searching documentation")).not.toBeInTheDocument();
  });

  it("does not put the question in the composer when regeneration fails before an answer", async () => {
    streamChat.mockImplementationOnce(stoppedStream).mockRejectedValueOnce({ status: 500 });
    renderInProvider(<ChatHarness />);
    sendQuestion("Original question");
    await stopQuestion();
    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Regenerate" })).toBeEnabled());
    expect(screen.getByRole("textbox", { name: "Message Support" })).toHaveValue("");
    expect(screen.getByText("Original partial")).toBeInTheDocument();
    expect(screen.getByText("Stopped")).toBeInTheDocument();
  });

  it.each(["New chat", "Reopen chat"])("%s restores the saved draft when editing", async (action) => {
    if (action === "Reopen chat") getConversation.mockResolvedValueOnce({ conversationId: "c-live", messages: [] });
    streamChat.mockImplementationOnce(completedStream);
    renderInProvider(action === "New chat" ? <NewChatHarness /> : <ReopenChatHarness />);
    sendQuestion("Original question");
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit message" })).toBeEnabled());
    const composer = screen.getByRole("textbox", { name: "Message Support" });
    fireEvent.change(composer, { target: { value: "Unsent draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    fireEvent.click(screen.getByRole("button", { name: action }));
    expect(composer).toHaveValue("Unsent draft");
    expect(screen.queryByRole("button", { name: "Cancel edit" })).not.toBeInTheDocument();
    if (action === "Reopen chat") await waitFor(() => expect(getConversation).toHaveBeenCalledWith("c-live"));
  });

  it.each(["button", "Escape"])("canceling an edit with %s restores the composer draft", async (method) => {
    streamChat.mockImplementationOnce(completedStream);
    renderInProvider(<ChatHarness />);
    sendQuestion("Original question");
    await waitFor(() => expect(screen.getByRole("button", { name: "Edit message" })).toBeEnabled());
    const composer = screen.getByRole("textbox", { name: "Message Support" });
    fireEvent.change(composer, { target: { value: "Unsent draft" } });
    fireEvent.click(screen.getByRole("button", { name: "Edit message" }));
    fireEvent.change(composer, { target: { value: "Changed edit" } });
    if (method === "button") fireEvent.click(screen.getByRole("button", { name: "Cancel edit" }));
    else {
      const onEscape = vi.fn();
      window.addEventListener("keydown", onEscape);
      fireEvent.keyDown(composer, { key: "Escape" });
      window.removeEventListener("keydown", onEscape);
      expect(onEscape).not.toHaveBeenCalled();
    }
    expect(composer).toHaveValue("Unsent draft");
    expect(screen.getByText("Original question")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel edit" })).not.toBeInTheDocument();
    expect(streamChat).toHaveBeenCalledOnce();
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
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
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

  it.each([false, true])("retries the same turn with a new key (existing conversation: %s)", async (existing) => {
    if (existing) {
      sessionStorage.setItem("support_conversation_id", "c-retry");
      getConversation.mockResolvedValue({ conversationId: "c-retry", messages: [] });
    }
    streamChat
      .mockImplementationOnce(async ({ onEvent }) => {
        onEvent({ type: "conversation", data: '{"conversation_id":"c-retry"}' });
        onEvent({ type: "token", data: '{"text":"Partial answer"}' });
        onEvent({ type: "error", data: '{"code":"internal","message":"Failed"}' });
      })
      .mockImplementationOnce(async ({ onEvent }) => {
        onEvent({ type: "token", data: '{"text":"Complete answer"}' });
        onEvent({ type: "done", data: "{}" });
      });

    renderInProvider(<ChatHarness />);
    if (existing) await screen.findByText("How can I help?");
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "Same question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    const retry = await screen.findByRole("button", { name: "Retry" });
    await waitFor(() => expect(retry).toBeEnabled());
    fireEvent.click(retry);

    expect(await screen.findByText("Complete answer")).toBeInTheDocument();
    expect(streamChat).toHaveBeenCalledTimes(2);
    const [original, retried] = streamChat.mock.calls.map(([request]) => request);
    expect(retried.message).toBe(original.message);
    expect(retried.conversationId).toBe("c-retry");
    if (existing) expect(retried.conversationId).toBe(original.conversationId);
    expect(retried.idempotencyKey).not.toBe(original.idempotencyKey);
    expect(screen.getAllByText("Same question")).toHaveLength(1);
    expect(screen.queryByText("Partial answer")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps the failed turn available if a retry receives a 409", async () => {
    streamChat
      .mockImplementationOnce(async ({ onEvent }) => {
        onEvent({ type: "error", data: '{"code":"internal","message":"Failed"}' });
      })
      .mockRejectedValueOnce({ status: 409 });
    renderInProvider(<ChatHarness />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "Original question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    const retry = await screen.findByRole("button", { name: "Retry" });
    await waitFor(() => expect(retry).toBeEnabled());
    fireEvent.click(retry);
    expect(await screen.findByText("This conversation is responding. Try again when it finishes.")).toBeInTheDocument();
    expect(screen.getAllByText("Original question")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
  });

  it.each(["unauthorized", "validation"])("does not offer retry for %s errors", async (code) => {
    streamChat.mockImplementation(async ({ onEvent }) => {
      onEvent({ type: "error", data: JSON.stringify({ code, message: "Failed" }) });
    });
    renderInProvider(<ChatHarness />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "Question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await screen.findByRole("alert");
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it.each(["forbidden", "not_found", "conflict", "rate_limited", "internal", "unavailable", "unknown"])(
    "offers retry for %s error events",
    async (code) => {
      streamChat.mockImplementation(async ({ onEvent }) => {
        onEvent({ type: "error", data: JSON.stringify({ code, message: "Failed" }) });
      });
      renderInProvider(<ChatHarness />);
      fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
        target: { value: "Question" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Send message" }));
      expect(await screen.findByRole("button", { name: "Retry" })).toBeInTheDocument();
    },
  );

  it("hides retry on an older turn while another reply is streaming", async () => {
    let finish;
    streamChat
      .mockImplementationOnce(async ({ onEvent }) => {
        onEvent({ type: "error", data: '{"code":"internal","message":"Failed"}' });
      })
      .mockImplementationOnce(({ onEvent }) => new Promise((resolve) => {
        finish = () => {
          onEvent({ type: "done", data: "{}" });
          resolve();
        };
      }));
    renderInProvider(<ChatHarness />);
    const composer = screen.getByRole("textbox", { name: "Message Support" });
    fireEvent.change(composer, { target: { value: "First" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    const retry = await screen.findByRole("button", { name: "Retry" });
    await waitFor(() => expect(retry).toBeEnabled());
    fireEvent.change(composer, { target: { value: "Second" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(retry).not.toBeInTheDocument();
    finish();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument());
  });

  it("renders the same answer and sources after reopening as during streaming", async () => {
    const sources = [{ title: "Guide", scope: "global", doc_id: "doc-1", version: 2 }];
    streamChat.mockImplementation(async ({ onEvent }) => {
      onEvent({ type: "conversation", data: '{"conversation_id":"c-live"}' });
      onEvent({ type: "token", data: '{"text":"Documented answer"}' });
      onEvent({ type: "sources", data: JSON.stringify({ items: sources }) });
      onEvent({ type: "done", data: "{}" });
    });
    fetchConversation.mockResolvedValue({
      conversation_id: "c-live",
      messages: {
        items: [{ message_id: "m-1", role: "assistant", text: "Documented answer", created_at: "now", sources }],
        next_cursor: null,
      },
    });
    const adapter = await vi.importActual("../api/conversationAdapter");
    getConversation.mockImplementation(adapter.getConversation);

    renderInProvider(<ReopenChatHarness />);
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "Question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    fireEvent.click(await screen.findByRole("button", { name: "Sources (1)" }));
    const liveAnswer = screen.getByText("Documented answer").closest("article");
    expect(within(liveAnswer).getByText("Guide")).toBeInTheDocument();
    expect(within(liveAnswer).getByText("Platform")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Reopen chat" }));
    await waitFor(() => expect(fetchConversation).toHaveBeenCalledWith("c-live", null));
    fireEvent.click(await screen.findByRole("button", { name: "Sources (1)" }));
    const reopenedAnswer = screen.getByText("Documented answer").closest("article");
    expect(within(reopenedAnswer).getByText("Guide")).toBeInTheDocument();
    expect(within(reopenedAnswer).getByText("Platform")).toBeInTheDocument();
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
    expect(await screen.findByText("The connection was interrupted. Your message was not sent again.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reconnect" }));

    expect(await screen.findByText("Restored answer")).toBeInTheDocument();
    expect(getConversation).toHaveBeenCalledWith("c-3");
    expect(streamChat).toHaveBeenCalledOnce();
  });

  it.each([
    ["mapped 429", new SupportApiError("rate_limited", "", 429, 17), "You are sending messages too quickly. Try again in 17 seconds."],
    ["HTTP response 429", { response: { status: 429, data: { error: { code: "rate_limited" } }, headers: { "retry-after": "13" } } }, "You are sending messages too quickly. Try again in 13 seconds."],
    ["server error", new SupportApiError("internal", "", 500), "Something went wrong on our side. Try again, or ask for a person."],
  ])("shows %s without offering reconnect", async (_name, error, expected) => {
    sessionStorage.setItem("support_conversation_id", "c-http");
    getConversation.mockResolvedValue({ conversationId: "c-http", messages: [] });
    streamChat.mockRejectedValue(error);
    renderInProvider(<ChatHarness />);
    await screen.findByText("How can I help?");
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), {
      target: { value: "Question" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText(expected)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reconnect" })).not.toBeInTheDocument();
    expect(screen.queryByText("The connection was interrupted. Your message was not sent again.")).not.toBeInTheDocument();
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
          <SupportPanelProvider>
          <SupportNavButton />
          <SupportChatRoot />
          <Routes>
            <Route path="/home" element={<p>Home</p>} />
            <Route path="/support" element={<SupportWorkspace />} />
          </Routes>
          </SupportPanelProvider>
        </SupportChatProvider>
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Support" }));
    fireEvent.click(screen.getByRole("button", { name: "Expand support workspace" }));
    expect(await screen.findByRole("button", { name: "Collapse to Support panel" })).toBeInTheDocument();
    expect(screen.getByText("Same answer")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Collapse to Support panel" }));
    expect(await screen.findByRole("button", { name: "Close support" })).toBeInTheDocument();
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
    expect(await screen.findByText("This conversation is responding. Try again when it finishes.")).toBeInTheDocument();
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
