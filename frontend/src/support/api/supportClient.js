import axios from "axios";
import { getAuthToken } from "../../utils/authToken";
import { handleExpiredSession } from "../../utils/expiredSession";
import { SupportApiError, readSupportError } from "./supportErrors";
import { parseSseStream } from "./sse";

const supportBaseUrl = import.meta.env.VITE_SUPPORT_API_URL;

export const supportClient = axios.create({
  baseURL: supportBaseUrl,
});

supportClient.interceptors.request.use((config) => {
  if (!supportBaseUrl) {
    throw new Error("VITE_SUPPORT_API_URL is not configured.");
  }

  const token = getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

supportClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401) {
      handleExpiredSession();
    }

    return Promise.reject(error);
  },
);

export const readRetryAfter = (headers) => {
  const value = typeof headers?.get === "function"
    ? headers.get("Retry-After")
    : headers?.["retry-after"] ?? headers?.["Retry-After"];
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

export const streamChat = async ({
  conversationId,
  message,
  idempotencyKey,
  signal,
  onEvent,
}) => {
  try {
    const response = await supportClient.post(
      "/v1/chat/stream",
      {
        ...(conversationId ? { conversation_id: conversationId } : {}),
        message,
      },
      {
        adapter: "fetch",
        responseType: "stream",
        signal,
        headers: {
          Accept: "text/event-stream",
          "Idempotency-Key": idempotencyKey,
        },
      },
    );

    await parseSseStream(response.data, onEvent);
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }

    if (error?.response) {
      const body = await readSupportError(error.response.data);
      throw new SupportApiError(
        body.code || "internal",
        body.message,
        error.response.status,
        readRetryAfter(error.response.headers),
      );
    }

    throw error;
  }
};

export const fetchConversationPage = async ({ limit, cursor }) => {
  const response = await supportClient.get("/v1/chat/conversations", {
    params: { limit, ...(cursor ? { cursor } : {}) },
  });
  return response.data;
};

export const fetchConversation = async (conversationId, cursor = null) => {
  const response = await supportClient.get(
    `/v1/chat/conversations/${encodeURIComponent(conversationId)}`,
    { params: cursor ? { cursor } : undefined },
  );
  return response.data;
};

export const deleteConversation = async (conversationId) => {
  try {
    const response = await supportClient.delete(
      `/v1/chat/conversations/${encodeURIComponent(conversationId)}`,
    );
    if (response.status !== 204) {
      throw new Error("Unexpected conversation deletion response.");
    }
  } catch (error) {
    if (
      error?.response?.status === 404 &&
      error.response.data?.error?.code === "not_found"
    ) return;
    throw error;
  }
};
