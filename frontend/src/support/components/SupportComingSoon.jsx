import PropTypes from "prop-types";
import { motion } from "framer-motion";
import { MessageCircle, Ticket, Users, Zap } from "lucide-react";
import usePrefersReducedMotion from "../usePrefersReducedMotion";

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
      <div className="mx-auto flex w-full max-w-[520px] flex-1 flex-col px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
        <div className="flex flex-col items-center text-center">
          <div className="relative flex h-16 w-16 items-center justify-center">
            {!reduceMotion && (
              <motion.span
                aria-hidden="true"
                data-testid="support-glow"
                className="absolute inset-0 rounded-full bg-[color:color-mix(in_srgb,var(--sc-accent)_25%,transparent)] blur-2xl"
                initial={{ opacity: 0.5, scale: 0.9 }}
                animate={{ opacity: [0.5, 0.9, 0.5], scale: [0.9, 1.1, 0.9] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              />
            )}
            <span className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-md border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-accent)]">
              <MessageCircle size={20} aria-hidden="true" />
              {!reduceMotion && (
                <span
                  aria-hidden="true"
                  data-testid="support-shimmer"
                  className="support-shimmer pointer-events-none absolute inset-0"
                />
              )}
            </span>
          </div>
          <p className="support-mono mt-2 inline-flex items-center gap-1.5 rounded-md border border-[var(--sc-border)] bg-[var(--sc-surface)] px-3 py-1 text-xs font-medium text-[var(--sc-text)]">
            <span className="h-2 w-2 rounded-full bg-[var(--sc-warn)]" aria-hidden="true" />
            Launching soon
          </p>
          <h2 className="mt-3 text-base font-medium text-[var(--sc-text)]">BytesBase Support is coming soon</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--sc-text-2)]">
            An assistant that answers your questions about BytesBase using our official documents, with sources you can check.
          </p>
        </div>

        <ul className="mt-4 grid gap-2">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <li
              key={title}
              className="flex gap-2 rounded-md border border-[var(--sc-border)] bg-[var(--sc-surface)] p-2.5"
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center text-[var(--sc-accent)]">
                <Icon size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[13px] font-medium text-[var(--sc-text)]">{title}</h3>
                <p className="mt-0.5 text-xs leading-4 text-[var(--sc-text-2)]">{text}</p>
              </div>
            </li>
          ))}
        </ul>

        <ol className="mt-4 grid grid-cols-3 gap-2" aria-label="Rollout">
          {STEPS.map((step) => (
            <li
              key={step.name}
              className={`support-mono min-w-0 rounded-md border bg-[var(--sc-surface)] px-1 py-1 text-center ${
                step.active
                  ? "border-[var(--sc-accent)] text-[var(--sc-text)]"
                  : "border-[var(--sc-border)] text-[var(--sc-text-muted)]"
              }`}
            >
              <p className="truncate text-xs font-medium">{step.name}</p>
              <p className="mt-0.5 text-xs">
                {step.status}
              </p>
            </li>
          ))}
        </ol>

        <button
          type="button"
          className="support-mono mt-4 flex min-h-11 w-full items-center justify-center rounded-md bg-[var(--sc-accent-solid)] px-4 text-sm font-medium text-white hover:bg-[var(--sc-accent-solid-hover)]"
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
