/* eslint-disable react/prop-types */

import EventFormField, { FORM_CONTROL } from "./EventFormField";

export default function ParticipationStep({ form, setField, errors, locks }) {
  const disabled = locks.all || locks.participation;
  const updateType = (type) => {
    setField("participation.type", type);
    if (type === "individual") {
      setField("participation.teamSize.min", 1);
      setField("participation.teamSize.max", 1);
    }
  };

  return (
    <div className="space-y-5">
      {locks.participation && !locks.all && (
        <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">
          Participation is locked because registration has closed or registrations already exist.
        </p>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <EventFormField id="participation-type" label="Participation" required error={errors["participation.type"]}>
          <select
            id="participation-type"
            className={FORM_CONTROL}
            value={form.participation.type}
            onChange={(event) => updateType(event.target.value)}
            disabled={disabled}
          >
            <option value="individual">Individual</option>
            <option value="team">Team</option>
          </select>
        </EventFormField>
        {form.participation.type === "team" && (
          <>
            <EventFormField id="team-size-min" label="Minimum team size" required error={errors["participation.teamSize.min"]}>
              <input
                id="team-size-min"
                type="number"
                min="1"
                className={FORM_CONTROL}
                value={form.participation.teamSize.min}
                onChange={(event) => setField("participation.teamSize.min", Number(event.target.value))}
                disabled={disabled}
              />
            </EventFormField>
            <EventFormField id="team-size-max" label="Maximum team size" required error={errors["participation.teamSize.max"]}>
              <input
                id="team-size-max"
                type="number"
                min="1"
                className={FORM_CONTROL}
                value={form.participation.teamSize.max}
                onChange={(event) => setField("participation.teamSize.max", Number(event.target.value))}
                disabled={disabled}
              />
            </EventFormField>
          </>
        )}
      </div>

      <EventFormField
        id="event-capacity"
        label="Maximum participants"
        error={errors["capacity.maxParticipants"]}
        hint="Leave empty for unlimited capacity."
      >
        <input
          id="event-capacity"
          type="number"
          min="1"
          className={FORM_CONTROL}
          value={form.capacity.maxParticipants ?? ""}
          onChange={(event) =>
            setField("capacity.maxParticipants", event.target.value ? Number(event.target.value) : null)
          }
          disabled={locks.all}
        />
      </EventFormField>
    </div>
  );
}
