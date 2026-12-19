import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ConversationHistory from "../ConversationHistory";
import MessageList from "../MessageList";
import { SupportChatProvider } from "../../chat/SupportChatContext";
import { getConversation, listConversations } from "../../api/conversationAdapter";
import { deleteConversation, streamChat } from "../../api/supportClient";
import SupportComposer from "../SupportComposer";

vi.mock("../../api/supportClient", () => ({
  deleteConversation: vi.fn(),
  streamChat: vi.fn(),
}));

vi.mock("../../../AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true }),
}));

vi.mock("../../../utils/authToken", () => ({
  getAuthToken: () => null,
}));

vi.mock("../../api/conversationAdapter", () => ({
  getConversation: vi.fn(),
  listConversations: vi.fn(),
}));

const renderHistory = () =>
  render(
    <MemoryRouter>
      <SupportChatProvider>
        <ConversationHistory />
        <MessageList />
        <SupportComposer />
      </SupportChatProvider>
    </MemoryRouter>,
  );

const page = (items, nextCursor = null) => ({ items, nextCursor });

beforeEach(() => {
  sessionStorage.clear();
  vi.resetAllMocks();
});

const row = (id, title) => ({
  conversationId: id, title, createdAt: "2026-01-02", updatedAt: "2026-01-02",
});

const openDelete = async (title) => {
  const button = await screen.findByRole("button", { name: `Delete conversation: ${title}` });
  fireEvent.click(button);
  return button;
};

const confirmDelete = () => {
  const dialog = screen.getByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
};

afterEach(() => {
  cleanup();
});

describe("conversation history", () => {
  it("shows loading, then the empty state", async () => {
    let resolvePage;
    listConversations.mockReturnValue(new Promise((resolve) => {
      resolvePage = resolve;
    }));

    renderHistory();
    expect(screen.getByLabelText("Loading conversations")).toBeInTheDocument();
    resolvePage(page([]));
    expect(await screen.findByText("No conversations yet")).toBeInTheDocument();
  });

  it("shows an error and retries the history request", async () => {
    listConversations
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(page([]));

    renderHistory();
    expect(await screen.findByText(
      "Something went wrong on our side. Try again, or ask for a person.",
    )).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("No conversations yet")).toBeInTheDocument();
  });

  it("shows the chat session message if history cannot be loaded due to a 401", async () => {
    listConversations.mockRejectedValue({ response: { status: 401 } });
    renderHistory();
    expect(await screen.findByText("Your chat session is invalid. Please try again later.")).toBeInTheDocument();
  });

  it("loads more in API order and opens a selected conversation", async () => {
    listConversations
      .mockResolvedValueOnce(page([
        { conversationId: "newer", title: null, createdAt: "2026-01-02", updatedAt: "2026-01-02" },
      ], "next"))
      .mockResolvedValueOnce(page([
        { conversationId: "older", title: "Older", createdAt: "2026-01-01", updatedAt: "2026-01-01" },
      ]));
    getConversation.mockResolvedValue({
      conversationId: "newer",
      messages: [
        { id: "m1", role: "user", text: "Question", createdAt: "now" },
        { id: "m2", role: "assistant", text: "Answer without stored sources", createdAt: "now" },
      ],
    });

    renderHistory();
    expect(await screen.findByText("Untitled chat")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Older")).toBeInTheDocument();
    expect(listConversations).toHaveBeenLastCalledWith("next");

    fireEvent.click(screen.getByText("Untitled chat"));
    await waitFor(() => expect(getConversation).toHaveBeenCalledWith("newer"));
    expect(sessionStorage.getItem("support_conversation_id")).toBe("newer");
    expect(await screen.findByText("Answer without stored sources")).toBeInTheDocument();
  });

  it("traps focus and returns it on cancel without deleting", async () => {
    listConversations.mockResolvedValue(page([row("c1", "Chat")]));
    renderHistory();
    const opener = await openDelete("Chat");
    const dialog = screen.getByRole("alertdialog");
    const cancel = within(dialog).getByRole("button", { name: "Cancel" });
    const remove = within(dialog).getByRole("button", { name: "Delete" });
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(cancel, { key: "Tab", shiftKey: true });
    expect(remove).toHaveFocus();
    fireEvent.keyDown(remove, { key: "Tab" });
    expect(cancel).toHaveFocus();
    fireEvent.keyDown(cancel, { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
    expect(deleteConversation).not.toHaveBeenCalled();
  });

  it("does not remove a pending row and reloads the first page after success", async () => {
    let finish;
    deleteConversation.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    listConversations
      .mockResolvedValueOnce(page([row("c1", "Chat")], "cursor"))
      .mockResolvedValueOnce(page([]));
    renderHistory();
    await openDelete("Chat");
    confirmDelete();
    expect(screen.getByText("Chat")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete conversation: Chat" })).toBeDisabled();
    finish();
    await waitFor(() => expect(listConversations).toHaveBeenLastCalledWith());
    expect(await screen.findByText("No conversations yet")).toBeInTheDocument();
    expect(deleteConversation).toHaveBeenCalledWith("c1");
  });

  it.each([
    ["conflict", { response: { status: 409 } }, "This conversation is responding. Try again when it finishes."],
    ["network", new Error("offline"), "Could not delete. Try again."],
    ["rate limit", { response: { status: 429, data: { error: { code: "rate_limited" } }, headers: { "retry-after": "13" } } }, "You are sending messages too quickly. Try again in 13 seconds."],
    ["unauthorized", { response: { status: 401 } }, "Your chat session is invalid. Please try again later."],
  ])("keeps the row and shows the %s error", async (_name, error, message) => {
    listConversations.mockResolvedValue(page([row("c1", "Chat")]));
    deleteConversation.mockRejectedValue(error);
    renderHistory();
    await openDelete("Chat");
    confirmDelete();
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText("Chat")).toBeInTheDocument();
    expect(listConversations).toHaveBeenCalledTimes(1);
  });

  it("clears and focuses the composer when deleting the open conversation", async () => {
    sessionStorage.setItem("support_conversation_id", "c1");
    getConversation.mockResolvedValue({
      conversationId: "c1",
      messages: [{ id: "m1", role: "assistant", text: "Open answer", createdAt: "now" }],
    });
    listConversations.mockResolvedValueOnce(page([row("c1", "Chat")])).mockResolvedValue(page([]));
    deleteConversation.mockResolvedValue();
    renderHistory();
    expect(await screen.findByText("Open answer")).toBeInTheDocument();
    await openDelete("Chat");
    confirmDelete();
    await waitFor(() => expect(sessionStorage.getItem("support_conversation_id")).toBeNull());
    expect(await screen.findByText("Ask about BytesBase")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Message Support" })).toHaveFocus());
  });

  it("keeps a different open conversation unchanged", async () => {
    sessionStorage.setItem("support_conversation_id", "current");
    getConversation.mockResolvedValue({
      conversationId: "current",
      messages: [{ id: "m1", role: "assistant", text: "Keep me", createdAt: "now" }],
    });
    listConversations.mockResolvedValueOnce(page([row("other", "Other")])).mockResolvedValue(page([]));
    deleteConversation.mockResolvedValue();
    renderHistory();
    await openDelete("Other");
    confirmDelete();
    expect(await screen.findByText("Keep me")).toBeInTheDocument();
    await waitFor(() => expect(deleteConversation).toHaveBeenCalledWith("other"));
    expect(sessionStorage.getItem("support_conversation_id")).toBe("current");
  });

  it("disables delete for the streaming conversation", async () => {
    sessionStorage.setItem("support_conversation_id", "c1");
    getConversation.mockResolvedValue({ conversationId: "c1", messages: [] });
    listConversations.mockResolvedValue(page([row("c1", "Chat")]));
    streamChat.mockImplementation(() => new Promise(() => {}));
    renderHistory();
    await screen.findByRole("button", { name: "Delete conversation: Chat" });
    await waitFor(() => expect(getConversation).toHaveBeenCalled());
    fireEvent.change(screen.getByRole("textbox", { name: "Message Support" }), { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(screen.getByRole("button", { name: "Delete conversation: Chat" })).toBeDisabled();
    expect(screen.getByTitle("Wait for the reply to finish or stop it")).toBeInTheDocument();
  });

  it("shares the updated history across multiple views", async () => {
    listConversations.mockResolvedValueOnce(page([row("c1", "Chat")])).mockResolvedValue(page([]));
    deleteConversation.mockResolvedValue();
    render(
      <MemoryRouter>
        <SupportChatProvider>
          <div data-testid="panel"><ConversationHistory /></div>
          <div data-testid="workspace"><ConversationHistory /></div>
        </SupportChatProvider>
      </MemoryRouter>,
    );
    const panel = screen.getByTestId("panel");
    const workspace = screen.getByTestId("workspace");
    fireEvent.click(await within(panel).findByRole("button", { name: "Delete conversation: Chat" }));
    fireEvent.click(within(panel).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(within(panel).queryByText("Chat")).not.toBeInTheDocument());
    expect(within(workspace).queryByText("Chat")).not.toBeInTheDocument();
    expect(listConversations).toHaveBeenCalledTimes(2);
  });

  it("deduplicates items when appending pages", async () => {
    listConversations
      .mockResolvedValueOnce(page([row("c1", "Chat")], "cursor"))
      .mockResolvedValueOnce(page([row("c1", "Chat"), row("c2", "Another")]));
    renderHistory();
    fireEvent.click(await screen.findByRole("button", { name: "Load more" }));
    await screen.findByText("Another");
    expect(screen.getAllByText("Chat")).toHaveLength(1);
  });
});
