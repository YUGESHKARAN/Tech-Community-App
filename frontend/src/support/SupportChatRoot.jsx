import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import SupportPanel from "./components/SupportPanel";
import "./support.css";

export default function SupportChatRoot() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const isWorkspace = location.pathname === "/support";

  useEffect(() => {
    if (!isWorkspace && location.state?.openSupport) {
      setOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [isWorkspace, location.pathname, location.state, navigate]);

  if (!isAuthenticated) return null;

  return (
    <>
      {!isWorkspace && (
        <button
          ref={triggerRef}
          className={`support-surface fixed ${location.pathname.startsWith("/viewpage/") ? "bottom-20" : "bottom-4"} right-4 z-[70] flex min-h-12 items-center gap-2 rounded-xl border border-violet-400/25 bg-[#0c0a17] px-4 text-sm font-medium text-slate-100 transition-colors hover:border-violet-400/50 hover:bg-violet-500/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40`}
          aria-label="Open Support"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <MessageCircle size={17} aria-hidden="true" />
          Support
        </button>
      )}
      <SupportPanel
        open={open && !isWorkspace}
        triggerRef={triggerRef}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
