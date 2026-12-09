import { useEffect, useLayoutEffect, useRef } from "react";
import PropTypes from "prop-types";
import { ArrowUp, Square } from "lucide-react";
import { useSupportChat } from "../chat/SupportChatContext";

export default function SupportComposer({ compact = false }) {
  const textareaRef = useRef(null);
  const { composerValue: value, setComposerValue: setValue, submitComposer, editing, cancelEditing, stopStreaming, streaming, offline, sendError, composerFocusVersion } = useSupportChat();
  const showCounter = value.length >= 1800;
  const maxTextareaHeight = 200;

  useEffect(() => {
    if (composerFocusVersion) textareaRef.current?.focus();
  }, [composerFocusVersion]);

  useEffect(() => {
    if (!editing) return undefined;
    const handleEscape = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      cancelEditing();
    };
    window.addEventListener("keydown", handleEscape, true);
    return () => window.removeEventListener("keydown", handleEscape, true);
  }, [editing, cancelEditing]);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const height = Math.min(textarea.scrollHeight, maxTextareaHeight);
    textarea.style.height = `${height}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxTextareaHeight ? "auto" : "hidden";
  }, [value]);

  const submit = async () => {
    if (!value.trim() || streaming || offline) return;
    const message = value;
    setValue("");
    const result = await submitComposer(message);
    if (result === "conflict" || result === "restored") setValue((current) => current || message);
  };

  return (
    <form
      className={`border-t border-white/[0.08] bg-[#0c0a17] px-3 pt-3 ${compact ? "sm:px-4" : "px-4"}`}
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="relative mx-auto max-w-[720px] rounded-2xl border border-white/[0.1] bg-[#12151c] p-1.5 focus-within:ring-2 focus-within:ring-violet-400/40 focus-within:ring-offset-2 focus-within:ring-offset-[#0c0a17]">
        <label className="sr-only" htmlFor={compact ? "support-message-panel" : "support-message-workspace"}>
          Message Support
        </label>
        <textarea
          ref={textareaRef}
          id={compact ? "support-message-panel" : "support-message-workspace"}
          className="block min-h-11 w-full resize-none bg-transparent py-2 pl-2 pr-12 text-sm leading-6 text-slate-100 placeholder:text-slate-500 focus:outline-none"
          placeholder={offline ? "You are offline" : "Ask a question"}
          value={value}
          maxLength={2000}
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
            // className="absolute bottom-1.5  right-1.5 flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.06] text-slate-100 transition-colors hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/50"
            className="absolute bottom-1.5  right-1.5 flex h-11 w-11 items-center justify-center  "
            onClick={stopStreaming}
          >
            <Square size={14} className="text-red-500 rounded bg-red-500" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            aria-label="Send message"
            title="Send message"
            disabled={!value.trim() || offline}
            className="absolute bottom-1.5 right-1.5 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500 text-white transition-colors hover:bg-violet-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/50 disabled:cursor-not-allowed disabled:bg-white/[0.08] disabled:text-slate-500"
          >
            <ArrowUp size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
      </div>
      {editing && (
        <button type="button" onClick={cancelEditing} className="mx-auto mt-2 block min-h-11 rounded-lg px-3 text-sm text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40">
          Cancel edit
        </button>
      )}
      {showCounter && (
        <p className="mx-auto mt-1 max-w-[720px] px-1 text-right text-xs tabular-nums text-slate-400" aria-live="polite">
          {value.length}/2,000
        </p>
      )}
      {sendError && <p className="mx-auto mt-2 max-w-[720px] text-sm text-rose-300" role="alert">{sendError}</p>}
      {offline && <p className="mx-auto mt-2 max-w-[720px] px-1 text-xs text-amber-300" role="status">You are offline.</p>}
    </form>
  );
}

SupportComposer.propTypes = {
  compact: PropTypes.bool,
};
