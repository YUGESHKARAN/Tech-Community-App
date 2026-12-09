import PropTypes from "prop-types";

export default function NavTooltip({ children }) {
  return (
    <span role="tooltip" className="pointer-events-none absolute right-0 top-full z-[49] mt-1 hidden whitespace-nowrap rounded-md border border-white/10 bg-[#12151c] px-2 py-1 text-xs text-slate-100 lg:group-hover:block lg:group-focus-within:block">
      {children}
    </span>
  );
}

NavTooltip.propTypes = {
  children: PropTypes.string.isRequired,
};
