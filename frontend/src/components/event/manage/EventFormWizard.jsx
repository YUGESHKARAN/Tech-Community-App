/* eslint-disable react/prop-types */

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { USE_MOCK } from "../../../api/eventsApi";
import { posterUrl } from "../../../utils/event/poster";
import useEventForm from "../../../hooks/event/useEventForm";
import BasicsStep from "./BasicsStep";
import EventFormStepper from "./EventFormStepper";
import ParticipationStep from "./ParticipationStep";
import ScheduleStep from "./ScheduleStep";
import ThemesScoringStep from "./ThemesScoringStep";
import PrizesFaqsSupportStep from "./PrizesFaqsSupportStep";
import ReviewStep from "./ReviewStep";

const STEPS = [
  BasicsStep,
  ParticipationStep,
  ScheduleStep,
  ThemesScoringStep,
  PrizesFaqsSupportStep,
  ReviewStep,
];

const STEP_PREFIXES = [
  ["title", "tagline", "venue", "overview", "category", "coverFile", "eligibility", "rules"],
  ["participation", "capacity"],
  [
    "schedule.registration",
    "schedule.teamFormation",
    "schedule.event",
    "schedule.submission",
    "schedule.judging",
    "schedule.results",
  ],
  ["themes", "schedule.themeRevealAt", "rubric", "pointsPolicy"],
  ["prizes", "faqs", "support"],
  [],
];

const BUTTON_CLASS =
  "rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-zinc-200 transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:cursor-not-allowed disabled:opacity-50";

const matchesStep = (key, prefixes) => prefixes.some((prefix) => key === prefix || key.startsWith(`${prefix}.`));

function LoadingPanel() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-3 py-8 md:px-4" aria-busy="true">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-white/5" />
      <div className="h-16 animate-pulse rounded-2xl bg-white/5" />
      <div className="h-72 animate-pulse rounded-2xl bg-white/5" />
    </div>
  );
}

function Notice({ title, message, backTo }) {
  return (
    <div className="mx-auto flex min-h-64 w-full max-w-2xl flex-col items-center justify-center gap-4 px-3 text-center md:px-4">
      <h1 className="text-xl font-bold text-zinc-100">{title}</h1>
      <p role="alert" className="text-sm text-zinc-400">{message}</p>
      <Link to={backTo} className={BUTTON_CLASS}>Back to events</Link>
    </div>
  );
}

export default function EventFormWizard({ mode, eventId }) {
  const navigate = useNavigate();
  const state = useEventForm(mode, eventId);
  const [activeStep, setActiveStep] = useState(0);
  const [coverPreview, setCoverPreview] = useState("");

  useEffect(() => {
    if (!state.coverFile) {
      setCoverPreview("");
      return undefined;
    }
    const previewUrl = URL.createObjectURL(state.coverFile);
    setCoverPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [state.coverFile]);

  if (USE_MOCK) {
    return <Notice title="Not available" message="Create and edit events are unavailable while event data is mocked." backTo="/events" />;
  }
  if (state.accessLoading) return <LoadingPanel />;
  if (state.loadError) {
    return <Notice title="Unable to load event form" message={state.loadError} backTo="/events" />;
  }
  if (!state.allowed) {
    return <Notice title="Not allowed" message="You do not have permission to use this event form." backTo="/events" />;
  }

  const Step = STEPS[activeStep];
  const existingCover = state.event?.coverKey ? posterUrl(state.event) : "";
  const stepProps = {
    form: state.form,
    setField: state.setField,
    errors: state.errors,
    locks: state.locks,
    disabled: state.locks.all,
  };

  const handleNext = () => {
    const errors = state.validate();
    const currentStepErrors = Object.keys(errors).filter((key) => matchesStep(key, STEP_PREFIXES[activeStep]));
    if (currentStepErrors.length === 0) setActiveStep((current) => Math.min(current + 1, STEPS.length - 1));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const errors = state.validate();
    if (Object.keys(errors).length > 0) {
      const firstInvalidStep = STEP_PREFIXES.findIndex((prefixes) =>
        Object.keys(errors).some((key) => matchesStep(key, prefixes))
      );
      setActiveStep(firstInvalidStep < 0 ? 0 : firstInvalidStep);
      return;
    }
    const savedEventId = await state.submit();
    if (savedEventId) navigate(`/events/${savedEventId}`);
  };

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-3 py-4 pb-12 md:px-4">
      <header className="space-y-2">
        <Link to="/manage/events" className="text-xs text-zinc-400 hover:text-zinc-200">
          ← Manage events
        </Link>
        <h1 className="text-3xl font-black leading-tight tracking-tight text-zinc-100 md:text-5xl">
          {mode === "create" ? "Create event" : "Edit event"}
        </h1>
        <p className="text-sm text-zinc-400">
          {mode === "create" ? "Set up the event details and publish it when ready." : "Update the event details that are currently editable."}
        </p>
      </header>

      {state.locks.all && (
        <p role="alert" className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-200">
          This event is {state.event.status} and is read-only.
        </p>
      )}
      {state.formError && (
        <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-300">
          {state.formError}
        </p>
      )}

      <section className="space-y-5 rounded-2xl border border-white/[0.07] bg-[#13161b] p-4 md:p-6">
        <EventFormStepper activeStep={activeStep} onSelect={setActiveStep} />
        <form onSubmit={handleSubmit} noValidate>
          <div className="min-h-72">
            {activeStep === 0 ? (
              <BasicsStep
                {...stepProps}
                isCreate={state.isCreate}
                coverFile={state.coverFile}
                coverPreview={coverPreview}
                existingCover={existingCover}
                setCoverFile={state.setCoverFile}
              />
            ) : activeStep === 5 ? (
              <ReviewStep
                form={state.form}
                coverPreview={coverPreview}
                existingCover={existingCover}
                errors={state.errors}
              />
            ) : (
              <Step {...stepProps} />
            )}
          </div>
          <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-white/[0.07] pt-4">
            <button
              type="button"
              className={BUTTON_CLASS}
              onClick={() => setActiveStep((current) => Math.max(current - 1, 0))}
              disabled={activeStep === 0 || state.busy}
            >
              Previous
            </button>
            {activeStep < STEPS.length - 1 ? (
              <button type="button" className={BUTTON_CLASS} onClick={handleNext} disabled={state.busy}>
                Continue
              </button>
            ) : (
              <button
                type="submit"
                className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-[#07120d] transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={state.busy || state.locks.all}
              >
                {state.busy ? "Saving…" : mode === "create" ? "Create event" : "Save changes"}
              </button>
            )}
          </div>
        </form>
      </section>
    </main>
  );
}
