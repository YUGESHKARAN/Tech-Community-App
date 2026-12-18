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
      className={`support-surface group relative h-[27px] w-[27px] shrink-0 items-center justify-center rounded-md text-[var(--sc-text-2)] hover:text-[var(--sc-text)] ${desktop ? "hidden lg:inline-flex" : "inline-flex lg:hidden"}`}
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
          className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[var(--sc-accent)] ring-2 ring-[var(--sc-bg)]"
        />
      )}
      <NavTooltip>{comingSoon ? "Support (coming soon)" : "Support"}</NavTooltip>
    </button>
  );
}

SupportNavButton.propTypes = {
  desktop: PropTypes.bool,
};
