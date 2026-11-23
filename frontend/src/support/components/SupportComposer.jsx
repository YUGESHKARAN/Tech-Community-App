import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Send, Square } from "lucide-react";
import { useSupportChat } from "../chat/SupportChatContext";

export default function SupportComposer({ compact = false }) {
  const [value, setValue] = useState("");
  const textareaRef = useRef(null);
  const { sendMessage, stopStreaming, streaming, offline, sendError, composerFocusVersion } = useSupportChat();
  const showCounter = value.length >= 1800;

  useEffect(() => {
    if (composerFocusVersion) textareaRef.current?.focus();
  }, [composerFocusVersion]);

  const submit = async () => {
    if (!value.trim() || streaming || offline) return;
    const message = value;
    setValue("");
    const result = await sendMessage(message);
    if (result === "conflict") setValue((current) => current || message);
  };

  return (
    <form
      className={`border-t border-white/[0.08] bg-[#0c0a17] p-3 ${compact ? "sm:p-4" : "p-4"}`}
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="mx-auto flex max-w-[720px] items-end gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] p-2 focus-within:border-violet-400/40">
        <label className="sr-only" htmlFor={compact ? "support-message-panel" : "support-message-workspace"}>
          Message Support
        </label>
        <textarea
          ref={textareaRef}
          id={compact ? "support-message-panel" : "support-message-workspace"}
          className="max-h-36 min-h-11 flex-1 resize-none rounded-md bg-transparent px-2 py-2 text-sm leading-5 text-slate-100 placeholder:text-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
          placeholder={offline ? "You are offline" : "Ask a question"}
          value={value}
          maxLength={2000}
          disabled={streaming || offline}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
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
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] text-slate-200 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
            onClick={stopStreaming}
          >
            <Square size={16} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            aria-label="Send message"
            disabled={!value.trim() || offline}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-violet-500 text-white transition-colors hover:bg-violet-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {sendError && <p className="mx-auto mt-2 max-w-[720px] text-sm text-rose-300" role="alert">{sendError}</p>}
      <div className="mx-auto mt-1 flex max-w-[720px] justify-between px-1">
        {showCounter ? (
          <span className="text-xs tabular-nums text-slate-400" aria-live="polite">
            {value.length}/2,000
          </span>
        ) : (
          <span />
        )}
        {offline && <span className="text-xs text-amber-300">You are offline.</span>}
      </div>
    </form>
  );
}

SupportComposer.propTypes = {
  compact: PropTypes.bool,
};
