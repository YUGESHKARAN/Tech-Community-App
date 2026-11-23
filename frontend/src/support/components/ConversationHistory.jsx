import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { LoaderCircle, RefreshCw, Trash2 } from "lucide-react";
import { useSupportChat } from "../chat/SupportChatContext";
import { STREAMING_DELETE_MESSAGE } from "../chat/useConversationHistory";
import DeleteConversationDialog from "./DeleteConversationDialog";

const formatRelativeDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const difference = Math.round((today - day) / 86400000);
  if (difference === 0) return "Today";
  if (difference === 1) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  }).format(date);
};

const LoadingRows = () => (
  <div className="space-y-2" aria-label="Loading conversations">
    {[0, 1, 2].map((item) => (
      <div
        key={item}
        className="h-14 animate-pulse rounded-xl border border-white/[0.08] bg-white/[0.04]"
      />
    ))}
  </div>
);

export default function ConversationHistory({ onSelect }) {
  const {
    conversationId, streaming, streamingConversationId, openConversation, newChat, history,
    ensureHistory, loadFirstPage, loadMore, removeConversation, focusComposer,
  } = useSupportChat();
  const [confirmId, setConfirmId] = useState(null);
  const openerRef = useRef(null);
  const { items, nextCursor, loading, loadingMore, error: errorMessage, deleting, deleteErrors } = history;

  useEffect(() => {
    ensureHistory();
  }, [ensureHistory]);

  const cancelDelete = () => {
    setConfirmId(null);
    openerRef.current?.focus();
  };

  const confirmDelete = async (id) => {
    setConfirmId(null);
    const wasOpen = await removeConversation(id);
    if (wasOpen) {
      onSelect?.();
      focusComposer();
    }
  };

  const selectConversation = async (id) => {
    await openConversation(id);
    onSelect?.();
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label="Conversation history">
      <div className="flex items-center justify-between gap-2 p-3">
        <h2 className="text-sm font-semibold text-slate-100">History</h2>
        <button
          className="min-h-11 rounded-lg bg-violet-500 px-3 text-xs font-medium text-white transition-colors hover:bg-violet-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
          onClick={() => {
            newChat();
            onSelect?.();
          }}
        >
          New chat
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {loading && items.length === 0 ? (
          <LoadingRows />
        ) : errorMessage && items.length === 0 ? (
          <div className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
            <p className="text-sm text-slate-300">{errorMessage}</p>
            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-violet-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
              onClick={loadFirstPage}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
            <p className="text-sm text-slate-300">No conversations yet</p>
            <button
              className="mt-2 min-h-11 rounded-lg px-3 text-sm text-violet-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
              onClick={() => {
                newChat();
                onSelect?.();
              }}
            >
              New chat
            </button>
          </div>
        ) : (
          <ul className="space-y-1">
            {items.map((item) => (
              <li key={item.conversationId} className="group">
                <div className={`flex items-center rounded-xl border ${
                  conversationId === item.conversationId
                    ? "border-violet-400/30 bg-violet-500/[0.08]"
                    : "border-transparent hover:border-white/[0.08] hover:bg-white/[0.04]"
                }`}>
                <button
                  className="min-h-14 min-w-0 flex-1 rounded-xl px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 disabled:opacity-50"
                  disabled={Boolean(deleting[item.conversationId])}
                  onClick={() => selectConversation(item.conversationId)}
                >
                  <span className="block truncate text-sm text-slate-200">
                    {item.title || "Untitled chat"}
                  </span>
                  <span className="mt-1 block text-xs tabular-nums text-slate-500">
                    {formatRelativeDate(item.updatedAt)}
                  </span>
                </button>
                <span title={streaming && streamingConversationId === item.conversationId ? STREAMING_DELETE_MESSAGE : undefined}>
                  <button
                    aria-label={`Delete conversation: ${item.title || "Untitled chat"}`}
                    disabled={Boolean(deleting[item.conversationId]) || (streaming && streamingConversationId === item.conversationId)}
                    onClick={(event) => {
                      openerRef.current = event.currentTarget;
                      setConfirmId(item.conversationId);
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 disabled:opacity-50 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
                  >
                    {deleting[item.conversationId]
                      ? <LoaderCircle size={18} className="animate-spin" aria-label="Deleting" />
                      : <Trash2 size={18} aria-hidden="true" />}
                  </button>
                </span>
                </div>
                {deleteErrors[item.conversationId] && (
                  <div className="px-3 text-xs text-rose-300" role="alert">
                    <span>{deleteErrors[item.conversationId]}</span>
                    <button className="ml-2 min-h-11 rounded-lg text-violet-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
                      disabled={Boolean(deleting[item.conversationId]) || (streaming && streamingConversationId === item.conversationId)}
                      onClick={() => confirmDelete(item.conversationId)}
                    >Retry</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {errorMessage && !loading && items.length > 0 && (
          <div className="mt-2 text-sm text-slate-300" role="alert">
          <p>{errorMessage}</p>
          <button
            className="mt-2 min-h-11 rounded-lg px-3 text-sm text-violet-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
            onClick={nextCursor ? loadMore : loadFirstPage}
          >
            Retry
          </button>
          </div>
        )}
        {nextCursor && !loading && !errorMessage && (
          <button
            className="mt-2 min-h-11 w-full rounded-lg border border-white/[0.08] text-sm text-slate-300 transition-colors hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 disabled:opacity-50"
            disabled={loadingMore}
            onClick={loadMore}
          >
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        )}
      </div>
      {confirmId && (
        <DeleteConversationDialog
          onCancel={cancelDelete}
          onConfirm={() => confirmDelete(confirmId)}
        />
      )}
    </section>
  );
}

ConversationHistory.propTypes = {
  onSelect: PropTypes.func,
};
