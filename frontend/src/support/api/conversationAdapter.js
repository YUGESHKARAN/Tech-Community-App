import { fetchConversation, fetchConversationPage } from "./supportClient";
import { applyMessageEvent } from "../chat/messageParts";

const HISTORY_PAGE_SIZE = 20;

export const listConversations = async (cursor = null) => {
  const response = await fetchConversationPage({
    limit: HISTORY_PAGE_SIZE,
    cursor,
  });

  if (!response || !Array.isArray(response.items)) {
    throw new Error("The conversation history response is invalid.");
  }

  const items = response.items.map((item) => {
    if (
      typeof item?.conversation_id !== "string" ||
      typeof item?.created_at !== "string" ||
      typeof item?.updated_at !== "string" ||
      !(item.title === null || typeof item.title === "string")
    ) {
      throw new Error("A conversation history item has an invalid shape.");
    }

    return {
      conversationId: item.conversation_id,
      title: item.title,
      createdAt: item.created_at,
      updatedAt: item.updated_at,
    };
  });

  if (
    response.next_cursor !== null &&
    typeof response.next_cursor !== "string"
  ) {
    throw new Error("The conversation history cursor is invalid.");
  }

  return { items, nextCursor: response.next_cursor };
};

export const getConversation = async (conversationId) => {
  const messages = [];
  const seenCursors = new Set();
  let cursor = null;
  let receivedConversationId = null;

  do {
    const response = await fetchConversation(conversationId, cursor);
    const pageMessages = response?.messages?.items;
    const nextCursor = response?.messages?.next_cursor;
    if (
      response?.conversation_id !== conversationId ||
      !Array.isArray(pageMessages) ||
      (nextCursor !== null && typeof nextCursor !== "string") ||
      (receivedConversationId && receivedConversationId !== response.conversation_id)
    ) {
      throw new Error("The conversation response is invalid.");
    }

    receivedConversationId = response.conversation_id;
    messages.push(...pageMessages);
    if (nextCursor && seenCursors.has(nextCursor)) {
      throw new Error("The conversation message cursor did not advance.");
    }
    if (nextCursor) seenCursors.add(nextCursor);
    cursor = nextCursor;
  } while (cursor);

  return {
    conversationId: receivedConversationId,
    messages: messages.map((message) => {
      if (
        typeof message?.message_id !== "string" ||
        !["assistant", "user"].includes(message.role) ||
        typeof message.text !== "string" ||
        typeof message.created_at !== "string" ||
        (message.sources != null && !Array.isArray(message.sources))
      ) {
        throw new Error("A conversation message has an invalid shape.");
      }

      return {
        id: message.message_id,
        role: message.role,
        text: message.text,
        createdAt: message.created_at,
        parts: message.role === "assistant" && Array.isArray(message.sources)
          ? applyMessageEvent([], "sources", { items: message.sources })
          : [],
      };
    }),
  };
};
