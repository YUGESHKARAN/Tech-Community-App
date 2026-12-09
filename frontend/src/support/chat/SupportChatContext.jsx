import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import PropTypes from "prop-types";
import { useAuth } from "../../AuthContext";
import {
  getConversation,
} from "../api/conversationAdapter";
import { streamChat } from "../api/supportClient";
import { ACTIVE_STREAM_CONFLICT_MESSAGE, getErrorMessage, SupportApiError } from "../api/supportErrors";
import {
  applyMessageEvent,
  MESSAGE_PART_REGISTRY,
  removeToolStatus,
} from "./messageParts";
import { getAuthToken } from "../../utils/authToken";
import { useConversationHistory } from "./useConversationHistory";

const SupportChatContext = createContext(null);
const CONVERSATION_STORAGE_KEY = "support_conversation_id";

const readStoredConversation = () => {
  try {
    return {
      conversationId: sessionStorage.getItem(CONVERSATION_STORAGE_KEY),
      failed: false,
    };
  } catch {
    return { conversationId: null, failed: true };
  }
};

const readRoleFromToken = (token) => {
  if (!token) return null;
  try {
    const encodedPayload = token.split(".")[1];
    if (!encodedPayload) return null;
    const base64 = encodedPayload.replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(
      atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")),
    );
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
};

const toMessageItems = (messages) =>
  messages.map((message) => ({
    id: message.id,
    role: message.role,
    text: message.role === "assistant" ? undefined : message.text,
    parts: message.role === "assistant"
      ? [{ key: "text", type: "text", text: message.text }, ...(message.parts || [])]
      : [],
    stopped: false,
  }));

export const SupportChatProvider = ({ children }) => {
  const [storedConversation] = useState(readStoredConversation);
  const [conversationId, setConversationId] = useState(
    storedConversation.conversationId,
  );
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const [streamingConversationId, setStreamingConversationId] = useState(null);
  const [sendError, setSendError] = useState("");
  const [composerValue, setComposerValue] = useState("");
  const [editing, setEditing] = useState(null);
  const [composerFocusVersion, setComposerFocusVersion] = useState(0);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [historyError, setHistoryError] = useState(null);
  const [reconnectAvailable, setReconnectAvailable] = useState(false);
  const [offline, setOffline] = useState(
    typeof navigator !== "undefined" && !navigator.onLine,
  );
  const [sessionStorageError, setSessionStorageError] = useState(
    storedConversation.failed,
  );
  const [role, setRole] = useState(() => readRoleFromToken(getAuthToken()));
  const editingRef = useRef(null);
  const conversationIdRef = useRef(conversationId);
  const controllerRef = useRef(null);
  const streamingRef = useRef(false);
  const streamingConversationIdRef = useRef(null);
  const assistantMessageIdRef = useRef(null);
  const streamFinishedRef = useRef(false);
  const initialConversationLoadRef = useRef(false);
  const conversationLoadRequestRef = useRef(0);
  const { isAuthenticated } = useAuth();

  const updateEditing = useCallback((value) => {
    editingRef.current = value;
    setEditing(value);
  }, []);

  useEffect(() => {
    setRole(isAuthenticated ? readRoleFromToken(getAuthToken()) : null);
  }, [isAuthenticated]);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const saveConversationId = useCallback((id) => {
    conversationIdRef.current = id;
    setConversationId(id);
    try {
      if (id) {
        sessionStorage.setItem(CONVERSATION_STORAGE_KEY, id);
      } else {
        sessionStorage.removeItem(CONVERSATION_STORAGE_KEY);
      }
      setSessionStorageError(false);
    } catch {
      setSessionStorageError(true);
    }
  }, []);

  const updateAssistant = useCallback((updater) => {
    const assistantId = assistantMessageIdRef.current;
    if (!assistantId) return;
    setMessages((current) =>
      current.map((item) =>
        item.id === assistantId
          ? { ...item, parts: updater(item.parts) }
          : item,
      ),
    );
  }, []);

  const openConversation = useCallback(async (id) => {
    if (editingRef.current) setComposerValue(editingRef.current.draft);
    updateEditing(null);
    const requestId = ++conversationLoadRequestRef.current;
    setLoadingConversation(true);
    setHistoryError(null);
    setReconnectAvailable(false);
    saveConversationId(id);
    try {
      const conversation = await getConversation(id);
      if (requestId !== conversationLoadRequestRef.current) return;
      saveConversationId(conversation.conversationId);
      setMessages(toMessageItems(conversation.messages));
    } catch (error) {
      if (requestId === conversationLoadRequestRef.current) {
        setHistoryError(getErrorMessage(error));
      }
    } finally {
      if (requestId === conversationLoadRequestRef.current) {
        setLoadingConversation(false);
      }
    }
  }, [saveConversationId, updateEditing]);

  useEffect(() => {
    if (!isAuthenticated) {
      conversationLoadRequestRef.current += 1;
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
      }
      assistantMessageIdRef.current = null;
      streamingRef.current = false;
      streamingConversationIdRef.current = null;
      setStreamingConversationId(null);
      setStreaming(false);
      setLoadingConversation(false);
      setReconnectAvailable(false);
      setMessages([]);
      setComposerValue("");
      updateEditing(null);
      setHistoryError(null);
      if (conversationIdRef.current) saveConversationId(null);
      return;
    }
    if (initialConversationLoadRef.current) return;
    initialConversationLoadRef.current = true;
    if (conversationIdRef.current) openConversation(conversationIdRef.current);
    // Load only the stored conversation on mount; live conversation events update
    // the id without replacing the in-memory streamed message parts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const newChat = useCallback(() => {
    conversationLoadRequestRef.current += 1;
    if (controllerRef.current) {
      controllerRef.current.abort();
      controllerRef.current = null;
    }
    assistantMessageIdRef.current = null;
    streamingRef.current = false;
    streamingConversationIdRef.current = null;
    setStreamingConversationId(null);
    setStreaming(false);
    setLoadingConversation(false);
    setSendError("");
    if (editingRef.current) setComposerValue(editingRef.current.draft);
    updateEditing(null);
    setReconnectAvailable(false);
    setHistoryError(null);
    setMessages([]);
    saveConversationId(null);
  }, [saveConversationId, updateEditing]);

  const historyStore = useConversationHistory({
    conversationIdRef,
    streamingRef,
    streamingConversationIdRef,
    newChat,
  });
  const { resetHistory } = historyStore;
  useEffect(() => {
    if (!isAuthenticated) resetHistory();
  }, [isAuthenticated, resetHistory]);

  const sendMessage = useCallback(async (rawMessage, retry = null) => {
    const message = rawMessage.trim();
    if (!message || message.length > 2000 || streamingRef.current || offline) return;
    if (retry && retry.conversationId !== conversationIdRef.current) return;

    const userMessageId = retry ? retry.userMessageId : crypto.randomUUID();
    const assistantMessageId = retry ? retry.assistantMessageId : crypto.randomUUID();
    const requestConversationId = retry ? retry.conversationId : conversationId;
    let streamConversationId = requestConversationId;
    let receivedAnswer = false;
    let restored = false;
    const restoreReplacement = () => {
      restored = true;
      setMessages((current) => current.map((item) => {
        if (item.id === assistantMessageId) return retry.previousAssistant;
        if (item.id === userMessageId) return retry.previousUser;
        return item;
      }));
    };
    const controller = new AbortController();
    controllerRef.current = controller;
    assistantMessageIdRef.current = assistantMessageId;
    streamFinishedRef.current = false;
    streamingRef.current = true;
    streamingConversationIdRef.current = requestConversationId;
    setStreamingConversationId(requestConversationId);
    setSendError("");
    setReconnectAvailable(false);
    setHistoryError(null);
    setStreaming(true);
    setMessages((current) => retry
      ? current.map((item) => {
        if (item.id === assistantMessageId) return { ...item, parts: [], stopped: false };
        if (retry.userMessageId && item.id === retry.userMessageId) return { ...item, text: message };
        return item;
      })
      : [
        ...current,
        { id: userMessageId, role: "user", text: message, parts: [] },
        { id: assistantMessageId, role: "assistant", parts: [], stopped: false },
      ]);

    try {
      await streamChat({
        conversationId: requestConversationId,
        message,
        idempotencyKey: crypto.randomUUID(),
        signal: controller.signal,
        onEvent: ({ type, data: rawData }) => {
          const knownEvent = [
            "conversation",
            "done",
            "error",
          ].includes(type) || Boolean(MESSAGE_PART_REGISTRY[type]);
          if (!knownEvent || MESSAGE_PART_REGISTRY[type]?.future) return;

          let data;
          try {
            data = JSON.parse(rawData);
          } catch {
            throw new Error("The support stream contained invalid event data.");
          }

          if (type === "conversation") {
            if (typeof data.conversation_id !== "string") {
              throw new Error("The support stream omitted its conversation id.");
            }
            streamConversationId = data.conversation_id;
            streamingConversationIdRef.current = data.conversation_id;
            setStreamingConversationId(data.conversation_id);
            saveConversationId(data.conversation_id);
            return;
          }
          if (type === "done") {
            receivedAnswer = true;
            streamFinishedRef.current = true;
            updateAssistant(removeToolStatus);
            return;
          }
          if (type === "error") {
            const mappedMessage = getErrorMessage(
              new SupportApiError(data.code, data.message),
            );
            if (retry?.restoreOnFailure && !receivedAnswer) {
              restoreReplacement();
              setSendError(mappedMessage);
              streamFinishedRef.current = true;
              return;
            }
            updateAssistant((parts) =>
              applyMessageEvent(removeToolStatus(parts), "error", {
                code: data.code,
                message: mappedMessage,
                ...(!["unauthorized", "validation"].includes(data.code) && {
                  retry: { message, conversationId: streamConversationId },
                }),
              }),
            );
            streamFinishedRef.current = true;
            return;
          }

          if (type === "token" && data.text) receivedAnswer = true;
          updateAssistant((parts) => applyMessageEvent(parts, type, data));
        },
      });

      if (!controller.signal.aborted && !streamFinishedRef.current) {
        if (retry?.restoreOnFailure && !receivedAnswer) {
          restoreReplacement();
          setSendError("The response ended before it finished.");
        }
        setReconnectAvailable(Boolean(conversationIdRef.current));
        if (!conversationIdRef.current && !(retry?.restoreOnFailure && !receivedAnswer)) {
          updateAssistant((parts) =>
            applyMessageEvent(parts, "error", {
              code: "internal",
              message: "The response ended before it finished.",
            }),
          );
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        controller.abort();
        if (error?.status === 409 || error?.response?.status === 409) {
          setMessages((current) => retry
            ? current.map((item) => {
              if (item.id === assistantMessageId) return retry.previousAssistant || { ...item, parts: retry.previousParts };
              if (item.id === userMessageId && retry.previousUser) return retry.previousUser;
              return item;
            })
            : current.filter(
              (item) => item.id !== userMessageId && item.id !== assistantMessageId,
            ));
          setSendError(ACTIVE_STREAM_CONFLICT_MESSAGE);
          return "conflict";
        }
        const messageText = getErrorMessage(error);
        if (retry?.restoreOnFailure && !receivedAnswer) {
          restoreReplacement();
          setSendError(messageText);
        } else {
          updateAssistant((parts) =>
            applyMessageEvent(parts, "error", {
              code: error.code || "internal",
              message: messageText,
            }),
          );
        }
        if (error?.status == null && error?.response?.status == null) {
          setReconnectAvailable(Boolean(conversationIdRef.current));
        }
      }
    } finally {
      if (controllerRef.current === controller) {
        streamingRef.current = false;
        streamingConversationIdRef.current = null;
        setStreamingConversationId(null);
        setStreaming(false);
        controllerRef.current = null;
      }
    }
    if (restored) return "restored";
  }, [conversationId, offline, saveConversationId, updateAssistant]);

  const retryMessage = useCallback((assistantMessageId, retry, previousParts) =>
    sendMessage(retry.message, { ...retry, assistantMessageId, previousParts }),
  [sendMessage]);

  const replaceTurn = useCallback((user, assistant, text) =>
    sendMessage(text, {
      conversationId: conversationIdRef.current,
      userMessageId: user.id,
      assistantMessageId: assistant.id,
      previousUser: user,
      previousAssistant: assistant,
      restoreOnFailure: true,
    }), [sendMessage]);

  const startEditing = useCallback((user, assistant) => {
    if (streamingRef.current) return;
    updateEditing({ user, assistant, draft: editingRef.current ? editingRef.current.draft : composerValue });
    setComposerValue(user.text);
    setComposerFocusVersion((version) => version + 1);
  }, [composerValue, updateEditing]);

  const cancelEditing = useCallback(() => {
    if (!editing) return;
    setComposerValue(editing.draft);
    updateEditing(null);
  }, [editing, updateEditing]);

  const submitComposer = useCallback(async (message) => {
    if (!editing) return sendMessage(message);
    const { user, assistant } = editing;
    updateEditing(null);
    return assistant.stopped || assistant.parts.some((part) => part.type === "error")
      ? replaceTurn(user, assistant, message)
      : sendMessage(message);
  }, [editing, replaceTurn, sendMessage, updateEditing]);

  const stopStreaming = useCallback(() => {
    if (!controllerRef.current) return;
    const stoppedId = assistantMessageIdRef.current;
    controllerRef.current.abort();
    controllerRef.current = null;
    streamingRef.current = false;
    streamingConversationIdRef.current = null;
    setStreamingConversationId(null);
    setMessages((current) =>
      current.map((item) =>
        item.id === stoppedId
          ? { ...item, stopped: true, parts: removeToolStatus(item.parts) }
          : item,
      ),
    );
    setStreaming(false);
  }, []);

  const reconnect = useCallback(async () => {
    if (conversationId) {
      await openConversation(conversationId);
    }
  }, [conversationId, openConversation]);

  const value = useMemo(() => ({
    conversationId,
    messages,
    streaming,
    streamingConversationId,
    loadingConversation,
    historyError,
    reconnectAvailable,
    offline,
    role,
    sessionStorageError,
    sendError,
    composerFocusVersion,
    composerValue,
    setComposerValue,
    editing,
    startEditing,
    cancelEditing,
    submitComposer,
    replaceTurn,
    focusComposer: () => setComposerFocusVersion((version) => version + 1),
    ...historyStore,
    sendMessage,
    retryMessage,
    stopStreaming,
    reconnect,
    openConversation,
    newChat,
  }), [
    conversationId,
    messages,
    streaming,
    streamingConversationId,
    loadingConversation,
    historyError,
    reconnectAvailable,
    offline,
    role,
    sessionStorageError,
    sendError,
    composerFocusVersion,
    composerValue,
    editing,
    startEditing,
    cancelEditing,
    submitComposer,
    replaceTurn,
    historyStore,
    sendMessage,
    retryMessage,
    stopStreaming,
    reconnect,
    openConversation,
    newChat,
  ]);

  return (
    <SupportChatContext.Provider value={value}>
      {children}
    </SupportChatContext.Provider>
  );
};

SupportChatProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useSupportChat = () => {
  const context = useContext(SupportChatContext);
  if (!context) {
    throw new Error("useSupportChat must be used within SupportChatProvider.");
  }
  return context;
};
