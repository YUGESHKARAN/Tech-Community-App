import { useEffect } from "react";
import { MessageCircle } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useSupportPanel } from "./SupportPanelContext";
import SupportPanel from "./components/SupportPanel";
import "./support.css";

const FALLBACK_ROUTES = ["/director", "/director/team"];

export default function SupportChatRoot() {
  const { open, openPanel, closePanel } = useSupportPanel();
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const isWorkspace = location.pathname === "/support";

  useEffect(() => {
    if (isAuthenticated && !isWorkspace && location.state?.openSupport) {
      openPanel();
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [isAuthenticated, isWorkspace, location.pathname, location.state, navigate, openPanel]);

  if (!isAuthenticated || isWorkspace) return null;

  return (
    <>
      {FALLBACK_ROUTES.includes(location.pathname) && (
        <button
          type="button"
          hidden={open}
          className={`support-surface fixed bottom-4 right-4 z-[70] ${open ? "hidden" : "flex"} min-h-12 items-center gap-2 rounded-xl border border-violet-400/25 bg-[#0c0a17] px-4 text-sm font-medium text-slate-100 transition-colors hover:border-violet-400/50 hover:bg-violet-500/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40`}
          aria-label="Open Support"
          aria-expanded={open}
          aria-controls="support-panel"
          onClick={(event) => openPanel(event.currentTarget)}
        >
          <MessageCircle size={17} aria-hidden="true" />
          Support
        </button>
      )}
      <SupportPanel open={open} onClose={closePanel} />
    </>
  );
}
