import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useAuth } from "../AuthContext";

const SupportPanelContext = createContext(null);

export function SupportPanelProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const restoreFocusRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) {
      restoreFocusRef.current = false;
      triggerRef.current = null;
      setOpen(false);
    }
  }, [isAuthenticated]);

  useLayoutEffect(() => {
    if (!open && restoreFocusRef.current) {
      restoreFocusRef.current = false;
      const trigger = triggerRef.current?.isConnected && window.getComputedStyle(triggerRef.current).display !== "none"
        ? triggerRef.current
        : Array.from(document.querySelectorAll('button[aria-controls="support-panel"]'))
          .find((button) => window.getComputedStyle(button).display !== "none");
      trigger?.focus({ preventScroll: true });
    }
  }, [open]);

  const openPanel = useCallback((trigger) => {
    if (!isAuthenticated) return;
    if (trigger) triggerRef.current = trigger;
    restoreFocusRef.current = false;
    setOpen(true);
  }, [isAuthenticated]);

  const closePanel = useCallback(() => {
    restoreFocusRef.current = true;
    setOpen(false);
  }, []);

  return (
    <SupportPanelContext.Provider value={{ open: isAuthenticated && open, openPanel, closePanel }}>
      {children}
    </SupportPanelContext.Provider>
  );
}

SupportPanelProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export function useSupportPanel() {
  const context = useContext(SupportPanelContext);
  if (!context) throw new Error("useSupportPanel must be used within SupportPanelProvider.");
  return context;
}
