import { useEffect, useLayoutEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import { CircleHelp, Pencil } from "lucide-react";
import PropTypes from "prop-types";
import { AssistantParts } from "../chat/messageParts";
import { useSupportChat } from "../chat/SupportChatContext";
import { getStarterQuestions } from "../chat/starterQuestions";
import { MAX_MESSAGE_LENGTH } from "../chat/messageLimits";

const AssistantMessage = ({ message, onRetry, retryDisabled }) => (
  <article className="max-w-[95%]">
    <AssistantParts parts={message.parts} onRetry={onRetry} retryDisabled={retryDisabled} />
    {message.stopped && (
      <p className="mt-2 text-xs text-slate-500">Stopped</p>
    )}
  </article>
);
AssistantMessage.propTypes = {
  message: PropTypes.object.isRequired,
  onRetry: PropTypes.func,
  retryDisabled: PropTypes.bool.isRequired,
};

const UserMessage = ({ message, assistant, editing, onEdit, onRegenerate, onChangeEdit, onSaveEdit, onCancelEdit, disabled }) => {
  const textareaRef = useRef(null);
  const isEditing = editing?.user.id === message.id;
  const sendsNewQuestion = isEditing && !editing.assistant.stopped && !editing.assistant.parts.some((part) => part.type === "error");

  useLayoutEffect(() => {
    if (!isEditing) return;
    const textarea = textareaRef.current;
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }, [isEditing]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    textarea.style.overflowY = textarea.scrollHeight > 200 ? "auto" : "hidden";
  }, [editing?.text, isEditing]);

  return (
    <article className={`group relative ml-auto rounded-xl border border-violet-400/15 bg-violet-500/[0.12] px-4 py-3 ${isEditing ? "w-full max-w-[720px]" : `max-w-[85%] ${assistant ? (assistant.stopped ? "pr-36" : "pr-12") : ""}`}`}>
      {isEditing ? (
        <form onSubmit={(event) => { event.preventDefault(); onSaveEdit(); }}>
          <textarea
            ref={textareaRef}
            aria-label="Edit message text"
            className="block min-h-11 w-full resize-none bg-transparent text-sm leading-6 text-slate-100 focus:outline-none"
            rows={1}
            value={editing.text}
            onChange={(event) => onChangeEdit(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (!disabled && editing.text.trim() && editing.text.length <= MAX_MESSAGE_LENGTH) onSaveEdit();
              }
            }}
          />
          {sendsNewQuestion && <p className="mt-1 text-xs text-slate-400">The original answer stays; this sends a new question.</p>}
          {editing.text.length >= 1800 && <p className="mt-1 text-right text-xs text-slate-400">{editing.text.length}/2,000</p>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <button type="button" aria-label="Cancel edit" onClick={onCancelEdit} className="min-h-11 rounded-lg px-3 text-xs text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40">Cancel</button>
            <button type="submit" disabled={disabled || !editing.text.trim() || editing.text.length > MAX_MESSAGE_LENGTH} className="min-h-11 rounded-lg bg-violet-500 px-3 text-xs text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 disabled:opacity-50">
              {sendsNewQuestion ? "Send as new question" : "Save"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-100">{message.text}</p>
          {assistant && (
            <div className="absolute right-0 top-1/2 flex -translate-y-1/2 items-center">
              {assistant.stopped && (
                <button type="button" disabled={disabled} onClick={onRegenerate} className="min-h-11 rounded-lg px-2 text-xs text-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 disabled:opacity-50">
                  Regenerate
                </button>
              )}
              <button type="button" aria-label="Edit message" disabled={disabled} onClick={onEdit} className="flex h-11 w-11 items-center justify-center rounded-lg text-violet-300 opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 disabled:opacity-50 lg:h-8 lg:w-8 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 lg:group-focus-within:opacity-100">
                <Pencil size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </>
      )}
    </article>
  );
};
UserMessage.propTypes = {
  message: PropTypes.object.isRequired,
  assistant: PropTypes.object,
  editing: PropTypes.object,
  onEdit: PropTypes.func,
  onRegenerate: PropTypes.func,
  onChangeEdit: PropTypes.func,
  onSaveEdit: PropTypes.func,
  onCancelEdit: PropTypes.func,
  disabled: PropTypes.bool,
};

export function EmptyState() {
  const { role, sendMessage } = useSupportChat();
  const questions = getStarterQuestions(role);
  return (
    <div className="mx-auto max-w-xl py-8">
      <div className="flex items-center gap-2">
        <CircleHelp className="text-violet-300" size={20} aria-hidden="true" />
        <h2 className="text-lg font-semibold text-slate-100">How can I help?</h2>
      </div>
      <p className="mt-2 text-sm text-slate-400">
        Ask about using BytesBase and its community features.
      </p>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {questions.slice(0, 4).map((question) => (
          <button
            key={question}
            className="min-h-12 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:border-violet-400/30 hover:bg-violet-500/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
            onClick={() => sendMessage(question)}
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function MessageList({ compact = false }) {
  const {
    messages,
    loadingConversation,
    historyError,
    reconnectAvailable,
    reconnect,
    retryMessage,
    streaming,
    offline,
    startEditing,
    replaceTurn,
    editing,
    setEditingText,
    submitEdit,
    cancelEditing,
  } = useSupportChat();
  const lastUserIndex = messages.reduce((last, message, index) => message.role === "user" ? index : last, -1);
  const lastAssistant = lastUserIndex >= 0 && messages[lastUserIndex + 1]?.role === "assistant" ? messages[lastUserIndex + 1] : null;
  const listRef = useRef(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const list = listRef.current;
    list?.scrollTo({
      top: list.scrollHeight,
      behavior: shouldReduceMotion ? "auto" : "smooth",
    });
  }, [messages, shouldReduceMotion]);

  return (
    <div
      ref={listRef}
      role="log"
      aria-live="polite"
      aria-label="Support conversation"
      className={`min-h-0 scrollbar-hide flex-1 overflow-y-auto ${compact ? "px-4 py-3" : "px-5 py-5"}`}
    >
      {loadingConversation ? (
        <div className="space-y-3" aria-label="Loading conversation">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-12 max-w-lg animate-pulse rounded-xl border border-white/[0.08] bg-white/[0.04]"
            />
          ))}
        </div>
      ) : historyError ? (
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
          <p className="text-sm text-slate-300">{historyError}</p>
          <button
            className="mt-2 min-h-11 rounded-lg px-3 text-sm text-violet-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
            onClick={reconnect}
          >
            Retry
          </button>
        </div>
      ) : messages.length === 0 ? (
        <EmptyState />
      ) : (
        <div className={`mx-auto flex w-full max-w-[720px] flex-col gap-5 ${compact ? "" : "pb-4"}`}>
          {messages.map((message, index) =>
            message.role === "user"
              ? <UserMessage
                  key={message.id}
                  message={message}
                  assistant={index === lastUserIndex ? lastAssistant : null}
                  editing={editing}
                  disabled={streaming || offline}
                  onEdit={() => startEditing(message, lastAssistant)}
                  onRegenerate={() => replaceTurn(message, lastAssistant, message.text)}
                  onChangeEdit={setEditingText}
                  onSaveEdit={submitEdit}
                  onCancelEdit={cancelEditing}
                />
              : <AssistantMessage
                  key={message.id}
                  message={message}
                  onRetry={message === lastAssistant ? (retry) => retryMessage(message, retry) : undefined}
                  retryDisabled={streaming || offline || Boolean(editing)}
                />,
          )}
          {reconnectAvailable && (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-3">
              <p className="text-sm text-slate-300">
                The connection was interrupted. Your message was not sent again.
              </p>
              <button
                className="mt-2 min-h-11 rounded-lg bg-violet-500 px-3 text-sm font-medium text-white hover:bg-violet-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
                onClick={reconnect}
              >
                Reconnect
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

MessageList.propTypes = {
  compact: PropTypes.bool,
};
