import PropTypes from "prop-types";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BadgeCheck, MessageCircle, Ticket, Users, Zap } from "lucide-react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(
    () => typeof window.matchMedia === "function" && window.matchMedia(REDUCED_MOTION_QUERY).matches,
  );

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return undefined;
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const update = () => setReduced(query.matches);
    query.addEventListener?.("change", update);
    return () => query.removeEventListener?.("change", update);
  }, []);

  return reduced;
};

const FEATURES = [
  {
    icon: Zap,
    title: "Instant answers",
    text: "Ask how a feature works and get an answer with the pages it came from.",
  },
  {
    icon: Users,
    title: "Built for your role",
    text: "Answers follow what students, coordinators and admins can do on the platform.",
  },
  {
    icon: Ticket,
    title: "Human help when needed",
    text: "When the assistant cannot answer, your question will be able to reach a maintainer.",
  },
];

const STEPS = [
  { name: "Answers", status: "In progress", active: true },
  { name: "Tickets", status: "Next", active: false },
  { name: "Integrations", status: "Later", active: false },
];

export default function SupportComingSoon({ onClose, closeLabel = "Got it" }) {
  const reduceMotion = usePrefersReducedMotion();

  return (
    <div
      className="support-surface flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
      data-testid="support-coming-soon"
    >
      <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 sm:px-6">
        <div className="flex flex-col items-center text-center">
          <div className="relative flex h-24 w-24 items-center justify-center">
            {!reduceMotion && (
              <motion.span
                aria-hidden="true"
                data-testid="support-glow"
                className="absolute inset-0 rounded-full bg-violet-500/25 blur-2xl"
                initial={{ opacity: 0.5, scale: 0.9 }}
                animate={{ opacity: [0.5, 0.9, 0.5], scale: [0.9, 1.1, 0.9] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              />
            )}
            <span className="relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-violet-400/30 bg-violet-500/[0.12] text-violet-200">
              <MessageCircle size={26} aria-hidden="true" />
              {!reduceMotion && (
                <span
                  aria-hidden="true"
                  data-testid="support-shimmer"
                  className="support-shimmer pointer-events-none absolute inset-0"
                />
              )}
            </span>
          </div>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-200">
            <BadgeCheck size={13} aria-hidden="true" />
            Launching soon
          </p>
          <h2 className="mt-4 text-xl font-semibold text-slate-100">BytesBase Support is coming soon</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            An assistant that answers your questions about BytesBase using our official documents, with sources you can check.
          </p>
        </div>

        <ul className="mt-6 space-y-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="flex gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/[0.12] text-violet-300">
                <Icon size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-medium text-slate-100">{title}</h3>
                <p className="mt-0.5 text-sm leading-5 text-slate-300">{text}</p>
              </div>
            </li>
          ))}
        </ul>

        <ol className="mt-6 grid grid-cols-3 gap-2" aria-label="Rollout">
          {STEPS.map((step) => (
            <li
              key={step.name}
              className={`min-w-0 rounded-lg border px-2 py-2 text-center ${
                step.active
                  ? "border-violet-400/40 bg-violet-500/10"
                  : "border-white/[0.08] bg-white/[0.02]"
              }`}
            >
              <p className="truncate text-sm font-medium text-slate-100">{step.name}</p>
              <p className={`mt-0.5 text-xs ${step.active ? "text-violet-200" : "text-slate-400"}`}>
                {step.status}
              </p>
            </li>
          ))}
        </ol>

        <button
          type="button"
          className="mt-6 flex min-h-11 w-full items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-medium text-white transition-colors hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/50"
          onClick={onClose}
        >
          {closeLabel}
        </button>
      </div>
    </div>
  );
}

SupportComingSoon.propTypes = {
  onClose: PropTypes.func.isRequired,
  closeLabel: PropTypes.string,
};
