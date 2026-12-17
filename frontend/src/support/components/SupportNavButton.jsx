import PropTypes from "prop-types";
import { MessageCircle } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import NavTooltip from "../../ui/NavTooltip";
import { useSupportPanel } from "../SupportPanelContext";
import { useSupportMode } from "../supportMode";

export default function SupportNavButton({ desktop = false }) {
  const { isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const { open, openPanel, closePanel } = useSupportPanel();
  const mode = useSupportMode();

  if (mode === "off" || !isAuthenticated || pathname === "/support") return null;
  const comingSoon = mode === "coming_soon";

  return (
    <button
      type="button"
      className={`group relative h-[27px] w-[27px] shrink-0 items-center justify-center rounded-md text-white/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 ${desktop ? "hidden lg:inline-flex" : "inline-flex lg:hidden"}`}
      aria-label={comingSoon ? "Support, coming soon" : "Support"}
      aria-expanded={open}
      aria-controls="support-panel"
      onClick={(event) => open ? closePanel() : openPanel(event.currentTarget)}
    >
      <MessageCircle size={20} aria-hidden="true" />
      {comingSoon && (
        <span
          aria-hidden="true"
          data-testid="support-soon-dot"
          className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-violet-400 ring-2 ring-[#0c0a17]"
        />
      )}
      <NavTooltip>{comingSoon ? "Support (coming soon)" : "Support"}</NavTooltip>
    </button>
  );
}

SupportNavButton.propTypes = {
  desktop: PropTypes.bool,
};
