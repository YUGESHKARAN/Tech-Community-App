import PropTypes from "prop-types";
import { MessageCircle } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../AuthContext";
import NavTooltip from "../../ui/NavTooltip";
import { useSupportPanel } from "../SupportPanelContext";

export default function SupportNavButton({ desktop = false }) {
  const { isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const { open, openPanel, closePanel } = useSupportPanel();

  if (!isAuthenticated || pathname === "/support") return null;

  return (
    <button
      type="button"
      className={`group relative h-[27px] w-[27px] shrink-0 items-center justify-center rounded-md text-white/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/40 ${desktop ? "hidden lg:inline-flex" : "inline-flex lg:hidden"}`}
      aria-label="Support"
      aria-expanded={open}
      aria-controls="support-panel"
      onClick={(event) => open ? closePanel() : openPanel(event.currentTarget)}
    >
      <MessageCircle size={20} aria-hidden="true" />
      <NavTooltip>Support</NavTooltip>
    </button>
  );
}

SupportNavButton.propTypes = {
  desktop: PropTypes.bool,
};
