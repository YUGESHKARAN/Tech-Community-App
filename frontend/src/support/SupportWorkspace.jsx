import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, History, Minimize2, Plus, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import ConversationHistory from "./components/ConversationHistory";
import MessageList from "./components/MessageList";
import SupportComposer from "./components/SupportComposer";
import { useSupportChat } from "./chat/SupportChatContext";
import { loadSupportFonts } from "./loadSupportFonts";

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

  useEffect(() => {
    void loadSupportFonts();
  }, []);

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
      className={`support-surface flex flex-col overflow-hidden bg-[var(--sc-bg)] text-[var(--sc-text)] outline-none [color-scheme:dark] ${
        overlay
          ? "fixed inset-0 top-[var(--impersonation-banner-h,0px)] z-[80] h-[calc(100dvh-var(--impersonation-banner-h,0px))] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
          : "h-[100dvh]"
      }`}
    >
      <header className="flex min-h-14 shrink-0 items-center gap-2 border-b border-[var(--sc-border)] px-3 pt-[env(safe-area-inset-top)] sm:px-5 md:pt-0">
        <button
          className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-sm text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)] md:hidden"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open conversation history"
        >
          <History size={17} aria-hidden="true" />
          <span className="hidden sm:inline">History</span>
        </button>
        <button
          className="hidden h-11 w-11 items-center justify-center rounded-lg text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)]  md:flex"
          onClick={() => setSidebarOpen((value) => !value)}
          aria-label={sidebarOpen ? "Collapse conversation sidebar" : "Expand conversation sidebar"}
          aria-expanded={sidebarOpen}
        >
          {sidebarOpen ? <ChevronLeft size={18} /> : <ChevronRight size={18} />}
        </button>
        <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--sc-ok)]" />
        <h1 className="support-mono min-w-0 flex-1 truncate whitespace-nowrap text-sm font-medium">support ~ bytesbase</h1>
        <button
          className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-sm text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)]"
          aria-label="New chat"
          onClick={() => {
            newChat();
            setDrawerOpen(false);
          }}
        >
          <Plus size={17} aria-hidden="true" />
          <span className="hidden sm:inline">New chat</span>
        </button>
        <button
          className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-sm text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)]"
          onClick={collapse}
          aria-label="Collapse to Support panel"
        >
          <Minimize2 size={17} aria-hidden="true" />
          <span className="hidden sm:inline">Collapse</span>
        </button>
      </header>
      {offline && (
        <p className="border-b border-[var(--sc-border)] px-4 py-2 text-xs text-[var(--sc-warn)]" role="status">
          You are offline. Reconnect to send a message.
        </p>
      )}
      {sessionStorageError && (
        <p className="border-b border-[var(--sc-border)] px-4 py-2 text-xs text-[var(--sc-warn)]" role="status">
          This conversation will not be remembered after you leave this page.
        </p>
      )}
      <div className="flex min-h-0 flex-1">
        {sidebarOpen && (
          <aside className="hidden w-[280px] shrink-0 border-r border-[var(--sc-border)] md:flex md:flex-col">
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
              className="fixed inset-0 z-40 bg-[color:color-mix(in_srgb,var(--sc-bg)_60%,transparent)] md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
              onClick={() => setDrawerOpen(false)}
            />
            <motion.aside
              className={`fixed inset-y-0 left-0 z-50 flex w-[min(86vw,320px)] flex-col border-r border-[var(--sc-border)] bg-[var(--sc-bg)] pt-[env(safe-area-inset-top)] md:hidden ${overlay ? "top-[var(--impersonation-banner-h,0px)]" : ""}`}
              initial={{ x: shouldReduceMotion ? 0 : -20, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: shouldReduceMotion ? 0 : -20, opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: "easeOut" }}
            >
              <div className="flex min-h-14 items-center justify-between border-b border-[var(--sc-border)] px-3">
                <h2 className="text-sm font-semibold">Conversations</h2>
                <button
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--sc-text-2)] "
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
