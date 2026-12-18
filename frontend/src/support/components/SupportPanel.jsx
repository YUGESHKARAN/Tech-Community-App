import { useEffect, useLayoutEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Maximize2, Square, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSupportChat } from "../chat/SupportChatContext";
import ConversationHistory from "./ConversationHistory";
import MessageList from "./MessageList";
import SupportComingSoon from "./SupportComingSoon";
import SupportComposer from "./SupportComposer";
import { loadSupportFonts } from "../loadSupportFonts";

const TABS = ["Chat", "History", "My tickets"];

function MyTicketsPlaceholder() {
  return (
    <div className="flex flex-1 items-center justify-center p-6 text-center">
      <p className="text-sm text-[var(--sc-text-2)]">Your tickets will appear here in a later phase.</p>
    </div>
  );
}

function PanelFrame({ open, onClose, headerExtras = null, children }) {
  const [desktop, setDesktop] = useState(false);
  const panelRef = useRef(null);
  const breakpointRef = useRef(null);

  useEffect(() => {
    if (open) void loadSupportFonts();
  }, [open]);

  useLayoutEffect(() => {
    // The probe uses the navbar's Tailwind lg breakpoint as the source of truth.
    const updateBreakpoint = () => {
      setDesktop(window.getComputedStyle(breakpointRef.current).display !== "none");
    };
    updateBreakpoint();
    window.addEventListener("resize", updateBreakpoint);
    return () => window.removeEventListener("resize", updateBreakpoint);
  }, []);

  useLayoutEffect(() => {
    if (open) panelRef.current?.focus({ preventScroll: true });
  }, [open]);

  useLayoutEffect(() => {
    if (!open || desktop) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open, desktop]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      const panel = panelRef.current;
      if (event.key === "Escape" && (!desktop || panel?.contains(document.activeElement))) {
        event.preventDefault();
        onClose();
        return;
      }
      if (!desktop && event.key === "Tab") {
        const controls = panel?.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        );
        if (!controls?.length) {
          event.preventDefault();
          panel?.focus();
          return;
        }
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    const keepFocusInside = (event) => {
      if (!desktop && !panelRef.current?.contains(event.target)) panelRef.current?.focus();
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", keepFocusInside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", keepFocusInside);
    };
  }, [desktop, onClose, open]);

  return (
    <>
      <span ref={breakpointRef} aria-hidden="true" className="fixed hidden h-0 w-0 lg:block" />
      {open && (
        <section
          id="support-panel"
          ref={panelRef}
          tabIndex={-1}
          role={desktop ? "complementary" : "dialog"}
          aria-modal={desktop ? undefined : "true"}
          aria-label="Support chat"
          className="support-surface fixed inset-0 top-[var(--impersonation-banner-h,0px)] z-[80] flex h-[calc(100dvh-var(--impersonation-banner-h,0px))] w-full max-w-full flex-col overflow-hidden bg-[var(--sc-bg)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-[var(--sc-text)] outline-none lg:inset-auto lg:right-0 lg:top-[var(--impersonation-banner-h,0px)] lg:w-[420px] lg:border-l lg:border-[var(--sc-border)] lg:pl-0 lg:pr-0 lg:shadow-xl"
        >
          <header className="support-mono flex min-h-14 items-center gap-2 border-b border-[var(--sc-border)] px-3 pt-[env(safe-area-inset-top)] lg:pt-0">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--sc-ok)]" />
            <h1 className="min-w-0 flex-1 truncate whitespace-nowrap text-sm font-medium">support ~ bytesbase</h1>
            {headerExtras}
            <button
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)]"
              onClick={onClose}
              aria-label="Close support"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>
          {children}
        </section>
      )}
    </>
  );
}

PanelFrame.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  headerExtras: PropTypes.node,
  children: PropTypes.node,
};

function LivePanel({ open, onClose }) {
  const [activeTab, setActiveTab] = useState("Chat");
  const location = useLocation();
  const navigate = useNavigate();
  const {
    offline,
    sessionStorageError,
    newChat,
    streaming,
    stopStreaming,
  } = useSupportChat();

  const openWorkspace = () => {
    navigate("/support", {
      state: { backgroundLocation: location, returnTo: location.pathname },
    });
  };

  const headerExtras = (
    <>
      {streaming && activeTab !== "Chat" && (
        <button
          className="flex h-11 min-w-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)]"
          onClick={stopStreaming}
        >
          <Square size={15} aria-hidden="true" />
          Stop response
        </button>
      )}
      <button
        className="flex h-11 min-w-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-xs text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)]"
        onClick={openWorkspace}
        aria-label="Expand support workspace"
      >
        <Maximize2 size={16} aria-hidden="true" />
        <span className="hidden sm:inline">Expand</span>
      </button>
    </>
  );

  return (
    <PanelFrame open={open} onClose={onClose} headerExtras={headerExtras}>
          <nav className="support-mono grid grid-cols-3 border-b border-[var(--sc-border)] px-2" aria-label="Support views">
            {TABS.map((tab) => (
              <button
                key={tab}
                className={`min-h-11 border-b-2 px-1 text-xs lowercase ${
                  activeTab === tab
                    ? "border-[var(--sc-accent)] text-[var(--sc-text)]"
                    : "border-transparent text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]"
                }`}
                aria-current={activeTab === tab ? "page" : undefined}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </nav>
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
          {activeTab === "Chat" ? (
            <>
              <div className="flex min-h-0 flex-1 flex-col">
                <div className="flex justify-end px-3 pt-2">
                  <button
                    className="min-h-11 rounded-lg px-3 text-xs text-[var(--sc-text-2)] hover:bg-[var(--sc-raised)] hover:text-[var(--sc-text)] "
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
    </PanelFrame>
  );
}

LivePanel.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default function SupportPanel({ open, onClose, comingSoon = false }) {
  if (!comingSoon) return <LivePanel open={open} onClose={onClose} />;
  return (
    <PanelFrame open={open} onClose={onClose}>
      <SupportComingSoon onClose={onClose} />
    </PanelFrame>
  );
}

SupportPanel.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  comingSoon: PropTypes.bool,
};
