import { useEffect, useLayoutEffect, useRef } from "react";
import PropTypes from "prop-types";
import { ArrowUp, Square } from "lucide-react";
import { useSupportChat } from "../chat/SupportChatContext";
import { MAX_MESSAGE_LENGTH } from "../chat/messageLimits";

export default function SupportComposer({ compact = false }) {
  const textareaRef = useRef(null);
  const { composerValue: value, setComposerValue: setValue, sendMessage, editing, stopStreaming, streaming, offline, composerFocusVersion } = useSupportChat();
  const maxTextareaHeight = 200;

  useEffect(() => {
    if (composerFocusVersion) textareaRef.current?.focus();
  }, [composerFocusVersion]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const height = Math.min(textarea.scrollHeight, maxTextareaHeight);
    textarea.style.height = `${height}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxTextareaHeight ? "auto" : "hidden";
  }, [value]);

  const submit = () => {
    if (!value.trim() || value.length > MAX_MESSAGE_LENGTH || streaming || offline || editing) return;
    const message = value;
    setValue("");
    void sendMessage(message);
  };

  return (
    <form
      className={`support-mono border-t border-[var(--sc-border)] bg-[var(--sc-bg)] px-3 pt-3 ${compact ? "sm:px-4" : "px-4"}`}
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="support-composer-field relative mx-auto max-w-[720px] rounded-md border border-[var(--sc-border)] bg-[var(--sc-surface)] p-1.5 focus-within:border-[var(--sc-accent)]">
        <span aria-hidden="true" className="pointer-events-none absolute left-3 top-3 text-[var(--sc-accent)]">&gt;</span>
        <label className="sr-only" htmlFor={compact ? "support-message-panel" : "support-message-workspace"}>
          Message Support
        </label>
        <textarea
          ref={textareaRef}
          id={compact ? "support-message-panel" : "support-message-workspace"}
          className="support-input support-composer-input block min-h-11 w-full resize-none bg-transparent py-2 pl-7 pr-12 text-sm leading-6 text-[var(--sc-text)] placeholder:text-[var(--sc-text-muted)]"
          placeholder={offline ? "You are offline" : "Ask a question"}
          value={value}
          maxLength={MAX_MESSAGE_LENGTH}
          disabled={streaming || offline}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
          rows={1}
        />
        {streaming ? (
          <button
            type="button"
            aria-label="Stop response"
            title="Stop response"
            className="absolute bottom-1.5 right-1.5 flex h-11 w-11 items-center justify-center"
            onClick={stopStreaming}
          >
            <Square size={14} className="rounded bg-[var(--sc-stop)] text-[var(--sc-stop)]" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            aria-label="Send message"
            title="Send message"
            disabled={!value.trim() || offline || Boolean(editing)}
            className="absolute bottom-1.5 right-1.5 flex h-11 w-11 items-center justify-center rounded-md bg-[var(--sc-accent-solid)] text-white hover:bg-[var(--sc-accent-solid-hover)] disabled:cursor-not-allowed disabled:bg-[var(--sc-raised)] disabled:text-[var(--sc-text-muted)] disabled:hover:bg-[var(--sc-raised)]"
          >
            <ArrowUp size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>
      {editing && <p className="mx-auto mt-2 max-w-[720px] px-1 text-xs text-[var(--sc-text-2)]">Save or cancel your edit first</p>}
      {value.length >= 1800 ? (
        <p className="mx-auto mt-1 max-w-[720px] px-1 text-right text-xs tabular-nums text-[var(--sc-text-muted)]" aria-live="polite">
          {value.length}/{MAX_MESSAGE_LENGTH}
        </p>
      ) : (
        <p className="mx-auto mt-1 max-w-[720px] px-1 text-right text-xs tabular-nums text-[var(--sc-text-muted)]">
          {value.length}/{MAX_MESSAGE_LENGTH}
        </p>
      )}
      {offline && <p className="mx-auto mt-2 max-w-[720px] px-1 text-xs text-[var(--sc-warn)]" role="status">You are offline.</p>}
    </form>
  );
}

SupportComposer.propTypes = {
  compact: PropTypes.bool,
};
