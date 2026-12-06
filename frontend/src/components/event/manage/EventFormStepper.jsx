/* eslint-disable react/prop-types */

const STEPS = [
  "Basics",
  "Participation",
  "Schedule",
  "Themes and scoring",
  "Prizes, FAQs and support",
  "Review",
];

export default function EventFormStepper({ activeStep, onSelect }) {
  return (
    <nav aria-label="Event form steps" className="overflow-x-auto">
      <ol className="flex min-w-max gap-2 pb-2">
        {STEPS.map((label, index) => {
          const active = activeStep === index;
          const complete = activeStep > index;
          return (
            <li key={label}>
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => index < activeStep && onSelect(index)}
                disabled={index >= activeStep}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  active
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                    : complete
                      ? "border-white/10 text-zinc-300 hover:bg-white/5"
                      : "border-white/[0.07] text-zinc-500"
                }`}
              >
                <span className="mr-1.5">{index + 1}.</span>{label}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
