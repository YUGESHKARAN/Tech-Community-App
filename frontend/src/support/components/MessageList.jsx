import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Pencil } from "lucide-react";
import PropTypes from "prop-types";
import { AssistantParts } from "../chat/messageParts";
import { useSupportChat } from "../chat/SupportChatContext";
import { getStarterQuestions } from "../chat/starterQuestions";
import { MAX_MESSAGE_LENGTH } from "../chat/messageLimits";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

const AssistantMessage = ({ message, onRetry, retryDisabled, streaming }) => (
  <article>
    <AssistantParts parts={message.parts} onRetry={onRetry} retryDisabled={retryDisabled} streaming={streaming} />
    {message.stopped && (
      <p className="support-mono mt-2 text-xs text-[var(--sc-text-muted)]">Stopped</p>
    )}
  </article>
);
AssistantMessage.propTypes = {
  message: PropTypes.object.isRequired,
  onRetry: PropTypes.func,
  retryDisabled: PropTypes.bool.isRequired,
  streaming: PropTypes.bool,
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
    <article className={`group relative ml-auto rounded-[10px] rounded-br-[2px] border border-[var(--sc-user-border)] bg-[var(--sc-user-bg)] px-4 py-3 ${isEditing ? "w-full max-w-[720px]" : `max-w-[88%] ${assistant ? (assistant.stopped ? "pr-36" : "pr-12") : ""}`}`}>
      {isEditing ? (
        <form onSubmit={(event) => { event.preventDefault(); onSaveEdit(); }}>
          <textarea
            ref={textareaRef}
            aria-label="Edit message text"
            className="support-input support-mono block min-h-11 w-full resize-none rounded-md border border-[var(--sc-user-border)] bg-[var(--sc-bg)] p-2 text-sm leading-6 text-[var(--sc-text)] focus:border-[var(--sc-accent)]"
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
          {sendsNewQuestion && <p className="mt-1 text-xs text-[var(--sc-text-2)]">The original answer stays; this sends a new question.</p>}
          {editing.text.length >= 1800 && <p className="mt-1 text-right text-xs text-[var(--sc-text-2)]">{editing.text.length}/2,000</p>}
          <div className="mt-2 flex flex-wrap justify-end gap-2">
            <button type="button" aria-label="Cancel edit" onClick={onCancelEdit} className="support-mono min-h-11 rounded-md border border-[var(--sc-user-border)] px-3 text-xs text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)] hover:text-[var(--sc-text)] lg:h-9 lg:min-h-0">Cancel</button>
            <button type="submit" disabled={disabled || !editing.text.trim() || editing.text.length > MAX_MESSAGE_LENGTH} className="support-mono min-h-11 rounded-md bg-[var(--sc-accent-solid)] px-3 text-xs text-white hover:bg-[var(--sc-accent-solid-hover)] disabled:cursor-not-allowed disabled:bg-[var(--sc-raised)] disabled:text-[var(--sc-text-muted)] lg:h-9 lg:min-h-0">
              {sendsNewQuestion ? "Send as new question" : "Save"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[var(--sc-text)]">{message.text}</p>
          {assistant && (
            <div className="absolute right-0 top-1/2 flex -translate-y-1/2 items-center">
              {assistant.stopped && (
                <button type="button" disabled={disabled} onClick={onRegenerate} className="support-mono min-h-11 rounded-md px-2 text-xs text-[var(--sc-text-2)] hover:text-[var(--sc-text)] disabled:cursor-not-allowed">
                  Regenerate
                </button>
              )}
              <button type="button" aria-label="Edit message" disabled={disabled} onClick={onEdit} className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--sc-text-2)] hover:text-[var(--sc-text)] opacity-100  disabled:cursor-not-allowed lg:h-8 lg:w-8 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100 lg:group-focus-within:opacity-100">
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

const READY_TEXT = "> support_ready";

export function EmptyState() {
  const { role, sendMessage } = useSupportChat();
  const questions = getStarterQuestions(role);
  const reducedMotion = usePrefersReducedMotion();
  const [characters, setCharacters] = useState(() => reducedMotion ? READY_TEXT.length : 0);

  useEffect(() => {
    if (reducedMotion) {
      setCharacters(READY_TEXT.length);
      return undefined;
    }
    if (characters >= READY_TEXT.length) return undefined;
    const timer = window.setTimeout(() => setCharacters((value) => value + 1), 70);
    return () => window.clearTimeout(timer);
  }, [characters, reducedMotion]);

  const shown = reducedMotion ? READY_TEXT.length : characters;
  return (
    <div className="mx-auto max-w-xl py-8">
      <div className="flex items-center gap-2">
        <div data-testid="support-ready-box" className="support-mono whitespace-pre text-xs text-[var(--sc-accent)]" aria-hidden="true">{"+-------------------+\n| "}{READY_TEXT.slice(0, shown)}<span className="support-caret">▍</span>{" ".repeat(READY_TEXT.length - shown + 2)}{"|\n+-------------------+"}</div>
      </div>
      <h2 className="mt-3 text-[15px] font-medium text-[var(--sc-text)]">Ask about BytesBase</h2>
      <p className="mt-2 text-sm text-[var(--sc-text-2)]">
        Ask about using BytesBase and its community features.
      </p>
      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {questions.slice(0, 4).map((question) => (
          <button
            key={question}
            className="min-h-12 rounded-md border border-[var(--sc-border)] bg-[var(--sc-surface)] px-3 py-2.5 text-left text-sm text-[var(--sc-text)] transition-colors duration-150 hover:bg-[var(--sc-raised)] focus-visible:bg-[var(--sc-raised)]"
            onClick={() => sendMessage(question)}
          >
            <span aria-hidden="true" className="support-mono mr-2 text-[var(--sc-link)]">&gt;</span>{question}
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
        <div className="space-y-3  max-w-lg mx-auto relative md:max-w-[720px] " aria-label="Loading conversation">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-12 w-full  animate-pulse rounded-xl border border-[var(--sc-border)] bg-[var(--sc-raised)]"
            />
          ))}
        </div>
      ) : historyError ? (
        <div className="rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface)] p-4">
          <p className="text-sm text-[var(--sc-text-2)]">{historyError}</p>
          <button
            className="mt-2 min-h-11 rounded-lg px-3 text-sm text-[var(--sc-text-2)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-raised)] "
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
                  streaming={streaming && message === lastAssistant}
                />,
          )}
          {reconnectAvailable && (
            <div className="rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface)] p-3">
              <p className="text-sm text-[var(--sc-text-2)]">
                The connection was interrupted. Your message was not sent again.
              </p>
              <button
                className="mt-2 min-h-11 rounded-lg bg-[var(--sc-accent-solid)] px-3 text-sm font-medium text-white hover:bg-[var(--sc-accent-solid-hover)] "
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
