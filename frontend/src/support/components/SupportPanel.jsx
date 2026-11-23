import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Maximize2, Square, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSupportChat } from "../chat/SupportChatContext";
import ConversationHistory from "./ConversationHistory";
import MessageList from "./MessageList";
import SupportComposer from "./SupportComposer";

const TABS = ["Chat", "History", "My tickets"];

function MyTicketsPlaceholder() {
  return (
    <div className="flex flex-1 items-center justify-center p-6 text-center">
      <p className="text-sm text-slate-400">Your tickets will appear here in a later phase.</p>
    </div>
  );
}

export default function SupportPanel({ open, onClose, triggerRef }) {
  const [activeTab, setActiveTab] = useState("Chat");
  const panelRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const {
    offline,
    sessionStorageError,
    newChat,
    streaming,
    stopStreaming,
  } = useSupportChat();

  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        triggerRef.current?.focus();
        return;
      }
      if (event.key === "Tab") {
        const controls = panelRef.current?.querySelectorAll(
          'button:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        );
        if (!controls?.length) {
          event.preventDefault();
          panelRef.current?.focus();
          return;
        }
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }

      SupportPanel.propTypes = {
        open: PropTypes.bool.isRequired,
        onClose: PropTypes.func.isRequired,
        triggerRef: PropTypes.shape({
          current: PropTypes.shape({
            focus: PropTypes.func,
          }),
        }).isRequired,
      };
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, open, triggerRef]);

  const openWorkspace = () => {
    navigate("/support", { state: { returnTo: location.pathname } });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="Support chat"
          className="support-surface fixed inset-x-0 bottom-0 z-[80] flex h-[min(85dvh,720px)] flex-col overflow-hidden rounded-t-xl border border-white/[0.08] bg-[#0c0a17] text-slate-100 outline-none md:inset-auto md:bottom-4 md:right-4 md:h-[min(75vh,720px)] md:w-[400px] md:rounded-xl"
          initial={{ opacity: 0, y: shouldReduceMotion ? 0 : 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: shouldReduceMotion ? 0 : 12 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: "easeOut" }}
        >
          <div className="flex justify-center pt-2 md:hidden" aria-hidden="true">
            <div className="h-1 w-9 rounded-full bg-white/20" />
          </div>
          <header className="flex min-h-14 items-center gap-2 border-b border-white/[0.08] px-3">
            <h1 className="flex-1 text-base font-semibold">Support</h1>
            {streaming && activeTab !== "Chat" && (
              <button
                className="flex h-11 items-center gap-2 rounded-lg px-3 text-xs text-slate-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
                onClick={stopStreaming}
              >
                <Square size={15} aria-hidden="true" />
                Stop response
              </button>
            )}
            <button
              className="flex h-11 items-center gap-2 rounded-lg px-3 text-xs text-slate-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
              onClick={openWorkspace}
              aria-label="Expand support workspace"
            >
              <Maximize2 size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Expand</span>
            </button>
            <button
              className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
              onClick={() => {
                onClose();
                triggerRef.current?.focus();
              }}
              aria-label="Close Support"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          <nav className="grid grid-cols-3 border-b border-white/[0.08] px-2" aria-label="Support views">
            {TABS.map((tab) => (
              <button
                key={tab}
                className={`min-h-11 border-b-2 px-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-400/40 ${
                  activeTab === tab
                    ? "border-violet-400 text-violet-200"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
                aria-current={activeTab === tab ? "page" : undefined}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </nav>
          {offline && (
            <p className="border-b border-white/[0.08] px-4 py-2 text-xs text-amber-300" role="status">
              You are offline. Reconnect to send a message.
            </p>
          )}
          {sessionStorageError && (
            <p className="border-b border-white/[0.08] px-4 py-2 text-xs text-amber-300" role="status">
              This conversation will not be remembered after you leave this page.
            </p>
          )}
          {activeTab === "Chat" ? (
            <>
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex justify-end px-3 pt-2">
                  <button
                    className="min-h-11 rounded-lg px-3 text-xs text-slate-400 hover:bg-white/[0.05] hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
                    onClick={newChat}
                  >
                    New chat
                  </button>
                </div>
                <MessageList compact />
              </div>
              <SupportComposer compact />
            </>
          ) : activeTab === "History" ? (
            <ConversationHistory onSelect={() => setActiveTab("Chat")} />
          ) : (
            <MyTicketsPlaceholder />
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
