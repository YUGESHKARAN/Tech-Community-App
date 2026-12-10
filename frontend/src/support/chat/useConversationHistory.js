import { useCallback, useRef, useState } from "react";
import { listConversations } from "../api/conversationAdapter";
import { deleteConversation } from "../api/supportClient";
import { ACTIVE_STREAM_CONFLICT_MESSAGE, getErrorMessage } from "../api/supportErrors";

export const STREAMING_DELETE_MESSAGE = "Wait for the reply to finish or stop it";

const initialHistory = {
  items: [],
  nextCursor: null,
  loading: false,
  loadingMore: false,
  loaded: false,
  error: "",
  deleting: {},
  deleteErrors: {},
};

export function useConversationHistory({ conversationIdRef, streamingRef, streamingConversationIdRef, newChat }) {
  const [history, setHistory] = useState(initialHistory);
  const loadedRef = useRef(false);
  const requestRef = useRef(0);
  const sessionRef = useRef(0);
  const deletingRef = useRef(new Set());

  const resetHistory = useCallback(() => {
    sessionRef.current += 1;
    requestRef.current += 1;
    loadedRef.current = false;
    deletingRef.current = new Set();
    setHistory(initialHistory);
  }, []);

  const loadFirstPage = useCallback(async () => {
    const request = ++requestRef.current;
    loadedRef.current = true;
    setHistory((state) => ({ ...state, nextCursor: null, loading: true, loadingMore: false, error: "" }));
    try {
      const page = await listConversations();
      if (request !== requestRef.current) return;
      setHistory((state) => ({
        ...state,
        items: page.items.filter((item, index, items) =>
          items.findIndex((other) => other.conversationId === item.conversationId) === index),
        nextCursor: page.nextCursor,
        loading: false,
        loaded: true,
      }));
    } catch (error) {
      if (request !== requestRef.current) return;
      setHistory((state) => ({
        ...state, loading: false, loaded: true, error: getErrorMessage(error),
      }));
    }
  }, []);

  const ensureHistory = useCallback(() => {
    if (!loadedRef.current) void loadFirstPage();
  }, [loadFirstPage]);

  const loadMore = useCallback(async () => {
    if (!history.nextCursor || history.loadingMore || history.loading) return;
    const request = requestRef.current;
    setHistory((state) => ({ ...state, loadingMore: true, error: "" }));
    try {
      const page = await listConversations(history.nextCursor);
      if (request !== requestRef.current) return;
      setHistory((state) => {
        const seen = new Set(state.items.map((item) => item.conversationId));
        const added = page.items.filter((item) => {
          if (seen.has(item.conversationId)) return false;
          seen.add(item.conversationId);
          return true;
        });
        return { ...state, items: [...state.items, ...added], nextCursor: page.nextCursor, loadingMore: false };
      });
    } catch (error) {
      if (request !== requestRef.current) return;
      setHistory((state) => ({ ...state, loadingMore: false, error: getErrorMessage(error) }));
    }
  }, [history.nextCursor, history.loadingMore, history.loading]);

  const removeConversation = useCallback(async (id) => {
    if (deletingRef.current.has(id)) return false;
    if (streamingRef.current && streamingConversationIdRef.current === id) return false;
    const session = sessionRef.current;
    deletingRef.current.add(id);
    setHistory((state) => ({
      ...state,
      deleting: { ...state.deleting, [id]: true },
      deleteErrors: { ...state.deleteErrors, [id]: "" },
    }));
    try {
      await deleteConversation(id);
      if (session !== sessionRef.current) return false;
      const wasOpen = conversationIdRef.current === id;
      if (wasOpen) newChat();
      setHistory((state) => ({
        ...state,
        items: state.items.filter((item) => item.conversationId !== id),
      }));
      void loadFirstPage();
      return wasOpen;
    } catch (error) {
      if (session !== sessionRef.current) return false;
      const status = error?.response?.status ?? error?.status;
      const message = status === 409
        ? ACTIVE_STREAM_CONFLICT_MESSAGE
        : status === 429 || status === 401 || status === 403
          ? getErrorMessage(error)
          : "Could not delete. Try again.";
      setHistory((state) => ({
        ...state,
        deleteErrors: { ...state.deleteErrors, [id]: message },
      }));
      return false;
    } finally {
      if (session === sessionRef.current) {
        deletingRef.current.delete(id);
        setHistory((state) => ({
          ...state,
          deleting: { ...state.deleting, [id]: false },
        }));
      }
    }
  }, [conversationIdRef, streamingRef, streamingConversationIdRef, newChat, loadFirstPage]);

  return { history, ensureHistory, loadFirstPage, loadMore, removeConversation, resetHistory };
}
