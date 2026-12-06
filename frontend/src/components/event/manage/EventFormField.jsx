/* eslint-disable react/prop-types */

export const FORM_CONTROL =
  "mt-1.5 w-full rounded-lg border border-white/10 bg-[#0f1216] px-3 py-2 text-sm text-zinc-100 outline-none transition focus:border-emerald-500/60 focus:ring-2 focus:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50";

export default function EventFormField({ id, label, required = false, error, hint, children }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-zinc-300">
        {label}{required && <span className="ml-1 text-red-300" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-zinc-500">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-xs text-red-300">{error}</p>}
    </div>
  );
}
