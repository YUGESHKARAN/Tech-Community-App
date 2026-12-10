import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";

export default function NavTooltip({ children }) {
  const tooltipRef = useRef(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const trigger = tooltipRef.current.parentElement;
    const dismiss = () => setDismissed(true);
    const reset = () => setDismissed(false);
    trigger.addEventListener("pointerdown", dismiss);
    trigger.addEventListener("pointerleave", reset);
    document.addEventListener("keydown", reset);
    return () => {
      trigger.removeEventListener("pointerdown", dismiss);
      trigger.removeEventListener("pointerleave", reset);
      document.removeEventListener("keydown", reset);
    };
  }, []);

  return (
    <span ref={tooltipRef} role="tooltip" className={`pointer-events-none absolute right-0 top-full z-[49] mt-1 hidden whitespace-nowrap rounded-md border border-white/10 bg-[#12151c] px-2 py-1 text-xs text-slate-100 ${dismissed ? "" : "lg:group-hover:block lg:group-focus-visible:block"}`}>
      {children}
    </span>
  );
}

NavTooltip.propTypes = {
  children: PropTypes.string.isRequired,
};
