import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, History, Minimize2, Plus, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import ConversationHistory from "./components/ConversationHistory";
import MessageList from "./components/MessageList";
import SupportComposer from "./components/SupportComposer";
import { useSupportChat } from "./chat/SupportChatContext";

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

export default function SupportWorkspace() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { newChat, offline, sessionStorageError } = useSupportChat();
  const rootRef = useRef(null);
  const overlay = Boolean(location.state?.backgroundLocation);

  const collapse = () => {
    if (overlay) {
      // Pops the overlay entry; the page behind was never unmounted.
      navigate(-1);
      return;
    }
    navigate(location.state?.returnTo || "/home", {
      state: { openSupport: true },
    });
  };
  const collapseRef = useRef(collapse);
  collapseRef.current = collapse;

  useLayoutEffect(() => {
    if (!overlay) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    rootRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [overlay]);

  useEffect(() => {
    if (!overlay) return undefined;
    const handleKeyDown = (event) => {
      const root = rootRef.current;
      if (event.key === "Escape") {
        event.preventDefault();
        collapseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const controls = root?.querySelectorAll(FOCUSABLE);
      if (!controls?.length) {
        event.preventDefault();
        root?.focus();
        return;
      }
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === root)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const keepFocusInside = (event) => {
      if (!rootRef.current?.contains(event.target)) rootRef.current?.focus();
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", keepFocusInside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", keepFocusInside);
    };
  }, [overlay]);

  return (
    <main
      ref={rootRef}
      id={overlay ? "support-workspace-overlay" : undefined}
      tabIndex={overlay ? -1 : undefined}
      role={overlay ? "dialog" : undefined}
      aria-modal={overlay ? "true" : undefined}
      aria-label={overlay ? "Support workspace" : undefined}
      className={`support-surface flex flex-col overflow-hidden bg-[#0c0a17] text-slate-100 outline-none [color-scheme:dark] ${
        overlay
          ? "fixed inset-0 top-[var(--impersonation-banner-h,0px)] z-[80] h-[calc(100dvh-var(--impersonation-banner-h,0px))] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
          : "h-[100dvh]"
      }`}
    >
      <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-white/[0.08] px-3 pt-[env(safe-area-inset-top)] sm:px-5 md:pt-0">
        <button
          className="flex h-11 items-center gap-2 rounded-lg px-3 text-sm text-slate-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 md:hidden"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open conversation history"
        >
          <History size={17} aria-hidden="true" />
          History
        </button>
        <button
          className="hidden h-11 w-11 items-center justify-center rounded-lg text-slate-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 md:flex"
          onClick={() => setSidebarOpen((value) => !value)}
          aria-label={sidebarOpen ? "Collapse conversation sidebar" : "Expand conversation sidebar"}
          aria-expanded={sidebarOpen}
        >
          {sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
        </button>
        <h1 className="flex-1 text-base font-semibold">Support</h1>
        <button
          className="flex h-11 items-center gap-2 rounded-lg px-3 text-sm text-slate-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
          onClick={() => {
            newChat();
            setDrawerOpen(false);
          }}
        >
          <Plus size={17} aria-hidden="true" />
          New chat
        </button>
        <button
          className="flex h-11 items-center gap-2 rounded-lg px-3 text-sm text-slate-300 hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
          onClick={collapse}
          aria-label="Collapse to Support panel"
        >
          <Minimize2 size={17} aria-hidden="true" />
          <span className="hidden sm:inline">Collapse</span>
        </button>
      </header>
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
      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <aside className="hidden w-[280px] shrink-0 border-r border-white/[0.08] md:flex md:flex-col">
            <ConversationHistory />
          </aside>
        )}
        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <MessageList />
          <SupportComposer />
        </section>
      </div>
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.button
              aria-label="Close conversation history"
              className="fixed inset-0 z-40 bg-black/60 md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              className={`fixed inset-y-0 left-0 z-50 flex w-[min(86vw,320px)] flex-col border-r border-white/[0.08] bg-[#0c0a17] pt-[env(safe-area-inset-top)] md:hidden ${overlay ? "top-[var(--impersonation-banner-h,0px)]" : ""}`}
              initial={{ x: shouldReduceMotion ? 0 : -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: shouldReduceMotion ? 0 : -20, opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: "easeOut" }}
            >
              <div className="flex min-h-14 items-center justify-between border-b border-white/[0.08] px-3">
                <h2 className="text-sm font-semibold">Conversations</h2>
                <button
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40"
                  aria-label="Close history drawer"
                  onClick={() => setDrawerOpen(false)}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <ConversationHistory onSelect={() => setDrawerOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </main>
  );
}
