import { useEffect } from "react";
import { MessageCircle } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useSupportPanel } from "./SupportPanelContext";
import SupportPanel from "./components/SupportPanel";
import { useSupportMode } from "./supportMode";
import "./support.css";

const FALLBACK_ROUTES = ["/director", "/director/team"];

export default function SupportChatRoot() {
  const { open, openPanel, closePanel } = useSupportPanel();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const mode = useSupportMode();
  const comingSoon = mode === "coming_soon";
  const isWorkspace = location.pathname === "/support";

  useEffect(() => {
    if (mode !== "off" && isAuthenticated && !isWorkspace && location.state?.openSupport) {
      openPanel();
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [mode, isAuthenticated, isWorkspace, location.pathname, location.state, navigate, openPanel]);

  if (mode === "off" || !isAuthenticated || isWorkspace) return null;

  return (
    <>
      {FALLBACK_ROUTES.includes(location.pathname) && (
        <button
          type="button"
          hidden={open}
          className={`support-surface support-mono fixed bottom-4 right-4 z-[70] ${open ? "hidden" : "flex"} min-h-12 items-center gap-2 rounded-md border border-[var(--sc-border)] bg-[var(--sc-bg)] px-4 text-sm font-medium text-[var(--sc-text)] hover:border-[var(--sc-accent)]`}
          aria-label={comingSoon ? "Open Support, coming soon" : "Open Support"}
          aria-expanded={open}
          aria-controls="support-panel"
          onClick={(event) => openPanel(event.currentTarget)}
        >
          <MessageCircle size={17} aria-hidden="true" />
          Support
          {comingSoon && (
            <span className="rounded-md bg-[var(--sc-raised)] px-2 py-0.5 text-xs font-medium text-[var(--sc-text)]" aria-hidden="true">
              Soon
            </span>
          )}
        </button>
      )}
      <SupportPanel open={open} onClose={closePanel} comingSoon={comingSoon} />
    </>
  );
}
