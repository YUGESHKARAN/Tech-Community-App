import { useEffect, useRef } from "react";
import PropTypes from "prop-types";

export default function DeleteConversationDialog({ onCancel, onConfirm }) {
  const cancelRef = useRef(null);
  const deleteRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
    } else if (event.key === "Tab") {
      event.stopPropagation();
      if (event.shiftKey && document.activeElement === cancelRef.current) {
        event.preventDefault();
        deleteRef.current?.focus();
      } else if (!event.shiftKey && document.activeElement === deleteRef.current) {
        event.preventDefault();
        cancelRef.current?.focus();
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-conversation-title"
        aria-describedby="delete-conversation-description"
        onKeyDown={handleKeyDown}
        className="w-full max-w-sm rounded-xl border border-white/[0.08] bg-[#12151c] p-5 text-slate-100"
      >
        <h2 id="delete-conversation-title" className="text-base font-semibold">
          Delete this conversation?
        </h2>
        <p id="delete-conversation-description" className="mt-3 text-sm text-slate-300">
          This permanently deletes the conversation and its messages. It cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button ref={cancelRef} onClick={onCancel} className="min-h-11 rounded-lg px-4 text-sm text-slate-200 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40">
            Cancel
          </button>
          <button ref={deleteRef} onClick={onConfirm} className="min-h-11 rounded-lg bg-violet-500 px-4 text-sm font-medium text-white hover:bg-violet-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40">
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}

DeleteConversationDialog.propTypes = {
  onCancel: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
};
