import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchConversation, fetchConversationPage } from "./supportClient";
import { getConversation, listConversations } from "./conversationAdapter";

vi.mock("./supportClient", () => ({
  fetchConversationPage: vi.fn(),
  fetchConversation: vi.fn(),
}));

describe("conversation history adapter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("uses the intended response shape without sorting and preserves untitled rows", async () => {
    fetchConversationPage.mockResolvedValue({
      items: [
        {
          conversation_id: "newest",
          title: null,
          created_at: "2026-01-02T00:00:00Z",
          updated_at: "2026-01-02T00:00:00Z",
        },
        {
          conversation_id: "older",
          title: "Older chat",
          created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z",
        },
      ],
      next_cursor: "cursor-1",
    });

    const page = await listConversations();

    expect(page.items.map((item) => item.conversationId)).toEqual([
      "newest",
      "older",
    ]);
    expect(page.items[0].title).toBeNull();
    expect(page.nextCursor).toBe("cursor-1");
    expect(fetchConversationPage).toHaveBeenCalledWith({
      limit: 20,
      cursor: null,
    });
  });

  it("rejects a response missing the documented title field", async () => {
    fetchConversationPage.mockResolvedValue({
      items: [{
        conversation_id: "id",
        created_at: "2026-01-02T00:00:00Z",
        updated_at: "2026-01-02T00:00:00Z",
      }],
      next_cursor: null,
    });

    await expect(listConversations()).rejects.toThrow(
      "A conversation history item has an invalid shape.",
    );
  });

  it("loads every message page in API order", async () => {
    fetchConversation
      .mockResolvedValueOnce({
        conversation_id: "c-1",
        messages: {
          items: [{ message_id: "m-1", role: "user", text: "First", created_at: "now" }],
          next_cursor: "m-1",
        },
      })
      .mockResolvedValueOnce({
        conversation_id: "c-1",
        messages: {
          items: [{ message_id: "m-2", role: "assistant", text: "Second", created_at: "now" }],
          next_cursor: null,
        },
      });

    const conversation = await getConversation("c-1");

    expect(conversation.messages.map((message) => message.id)).toEqual(["m-1", "m-2"]);
    expect(fetchConversation).toHaveBeenNthCalledWith(1, "c-1", null);
    expect(fetchConversation).toHaveBeenNthCalledWith(2, "c-1", "m-1");
  });
});
