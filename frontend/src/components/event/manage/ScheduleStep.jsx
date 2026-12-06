/* eslint-disable react/prop-types */

import EventFormField, { FORM_CONTROL } from "./EventFormField";

const SCHEDULE_FIELDS = [
  ["registrationOpensAt", "Registration opens", true],
  ["registrationClosesAt", "Registration closes", true],
  ["teamFormationClosesAt", "Team formation closes", false],
  ["eventStartsAt", "Event starts", true],
  ["eventEndsAt", "Event ends", true],
  ["submissionDeadlineAt", "Submission deadline", true],
  ["judgingStartsAt", "Judging starts", true],
  ["judgingEndsAt", "Judging ends", true],
  ["resultsPublishAt", "Results publish", true],
];

export default function ScheduleStep({ form, setField, errors, locks }) {
  return (
    <div className="space-y-5">
      {locks.schedule && !locks.all && (
        <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">
          Schedule is locked after registration closes.
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {SCHEDULE_FIELDS.map(([key, label, required]) => (
          <EventFormField
            key={key}
            id={`schedule-${key}`}
            label={label}
            required={required}
            error={errors[`schedule.${key}`]}
          >
            <input
              id={`schedule-${key}`}
              type="datetime-local"
              className={FORM_CONTROL}
              value={form.schedule[key]}
              onChange={(event) => setField(`schedule.${key}`, event.target.value)}
              disabled={locks.all || locks.schedule}
              required={required}
            />
          </EventFormField>
        ))}
      </div>
    </div>
  );
}
