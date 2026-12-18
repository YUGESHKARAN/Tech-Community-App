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
        className="h-14 animate-pulse rounded-xl border border-[var(--sc-border)] bg-[var(--sc-raised)]"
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
        <h2 className="text-sm font-semibold text-[var(--sc-text)]">History</h2>
        <button
          className="min-h-11 rounded-lg bg-[var(--sc-accent-solid)] px-3 text-xs font-medium text-white transition-colors hover:bg-[var(--sc-accent-solid-hover)] "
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
          <div className="space-y-3 rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface)] p-4">
            <p className="text-sm text-[var(--sc-text-2)]">{errorMessage}</p>
            <button
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-[var(--sc-text-2)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-raised)] "
              onClick={loadFirstPage}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-[var(--sc-border)] bg-[var(--sc-surface)] p-4">
            <p className="text-sm text-[var(--sc-text-2)]">No conversations yet</p>
            <button
              className="mt-2 min-h-11 rounded-lg px-3 text-sm text-[var(--sc-text-2)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-raised)] "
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
                    ? "border-[var(--sc-accent)] bg-[var(--sc-raised)]"
                    : "border-transparent hover:border-[var(--sc-border)] hover:bg-[var(--sc-raised)]"
                }`}>
                <button
                  className="min-h-14 min-w-0 flex-1 rounded-xl px-3 py-2 text-left  disabled:cursor-not-allowed"
                  disabled={Boolean(deleting[item.conversationId])}
                  onClick={() => selectConversation(item.conversationId)}
                >
                  <span className="block truncate text-sm text-[var(--sc-text)]">
                    {item.title || "Untitled chat"}
                  </span>
                  <span className="mt-1 block text-xs tabular-nums text-[var(--sc-text-muted)]">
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
                    className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)] hover:text-[var(--sc-text)]  disabled:cursor-not-allowed md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
                  >
                    {deleting[item.conversationId]
                      ? <LoaderCircle size={18} className="animate-spin" aria-label="Deleting" />
                      : <Trash2 size={18} aria-hidden="true" />}
                  </button>
                </span>
                </div>
                {deleteErrors[item.conversationId] && (
                  <div className="px-3 text-xs text-[var(--sc-danger)]" role="alert">
                    <span>{deleteErrors[item.conversationId]}</span>
                    <button className="ml-2 min-h-11 rounded-lg text-[var(--sc-text-2)] hover:text-[var(--sc-text)] "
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
          <div className="mt-2 text-sm text-[var(--sc-text-2)]" role="alert">
          <p>{errorMessage}</p>
          <button
            className="mt-2 min-h-11 rounded-lg px-3 text-sm text-[var(--sc-text-2)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-raised)] "
            onClick={nextCursor ? loadMore : loadFirstPage}
          >
            Retry
          </button>
          </div>
        )}
        {nextCursor && !loading && !errorMessage && (
          <button
            className="mt-2 min-h-11 w-full rounded-lg border border-[var(--sc-border)] text-sm text-[var(--sc-text-2)] transition-colors hover:bg-[var(--sc-raised)]  disabled:cursor-not-allowed"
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
