/* eslint-disable react/prop-types */

import EventFormField, { FORM_CONTROL } from "./EventFormField";

const EMPTY_CRITERION = { key: "", label: "", weight: 1 };

export default function ThemesScoringStep({ form, setField, errors, locks }) {
  const themesDisabled = locks.all || locks.themes;
  const rubricDisabled = locks.all || locks.rubric;
  const themesText = form.themes.join("\n");
  const changeThemes = (value) =>
    setField("themes", value.split("\n").map((theme) => theme.trim()).filter(Boolean));
  const changeAward = (index, key, value) =>
    setField(`pointsPolicy.placeAwards.${index}.${key}`, Number(value));

  return (
    <div className="space-y-6">
      {locks.themes && !locks.all && (
        <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">
          Themes and their reveal time are locked because themes have been revealed.
        </p>
      )}
      {locks.rubric && !locks.all && (
        <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">
          Rubric is locked because judging has started.
        </p>
      )}
      <EventFormField id="event-themes" label="Themes" error={errors.themes} hint="One theme per line; up to 10 themes.">
        <textarea
          id="event-themes"
          className={`${FORM_CONTROL} min-h-28`}
          value={themesText}
          onChange={(event) => changeThemes(event.target.value)}
          disabled={themesDisabled}
        />
      </EventFormField>
      <EventFormField
        id="theme-reveal-at"
        label="Themes reveal at"
        error={errors["schedule.themeRevealAt"]}
        hint="Leave empty to keep the current reveal time. New events reveal themes when they are created."
      >
        <input
          id="theme-reveal-at"
          type="datetime-local"
          className={FORM_CONTROL}
          value={form.schedule.themeRevealAt}
          onChange={(event) => setField("schedule.themeRevealAt", event.target.value)}
          disabled={themesDisabled}
        />
      </EventFormField>

      <section className="space-y-4 rounded-2xl border border-white/[0.07] bg-[#13161b] p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-zinc-100">Judging rubric</h3>
          <button
            type="button"
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/5 disabled:opacity-50"
            onClick={() => setField("rubric", [...form.rubric, { ...EMPTY_CRITERION }])}
            disabled={rubricDisabled}
          >
            Add criterion
          </button>
        </div>
        {errors.rubric && <p role="alert" className="text-xs text-red-300">{errors.rubric}</p>}
        {form.rubric.map((criterion, index) => (
          <div key={`rubric-${index}`} className="grid gap-3 md:grid-cols-[1fr_1fr_120px_auto]">
            <EventFormField id={`rubric-key-${index}`} label={`Criterion ${index + 1} key`} error={errors[`rubric.${index}.key`]}>
              <input
                id={`rubric-key-${index}`}
                className={FORM_CONTROL}
                maxLength={40}
                value={criterion.key}
                onChange={(event) => setField(`rubric.${index}.key`, event.target.value)}
                disabled={rubricDisabled}
              />
            </EventFormField>
            <EventFormField id={`rubric-label-${index}`} label="Label" error={errors[`rubric.${index}.label`]}>
              <input
                id={`rubric-label-${index}`}
                className={FORM_CONTROL}
                maxLength={120}
                value={criterion.label}
                onChange={(event) => setField(`rubric.${index}.label`, event.target.value)}
                disabled={rubricDisabled}
              />
            </EventFormField>
            <EventFormField id={`rubric-weight-${index}`} label="Weight (%)" error={errors[`rubric.${index}.weight`]}>
              <input
                id={`rubric-weight-${index}`}
                type="number"
                min="1"
                max="100"
                className={FORM_CONTROL}
                value={criterion.weight}
                onChange={(event) => setField(`rubric.${index}.weight`, Number(event.target.value))}
                disabled={rubricDisabled}
              />
            </EventFormField>
            <button
              type="button"
              className="self-end rounded-lg px-2 py-2 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
              aria-label={`Remove criterion ${index + 1}`}
              onClick={() => setField("rubric", form.rubric.filter((_, itemIndex) => itemIndex !== index))}
              disabled={rubricDisabled}
            >
              Remove
            </button>
          </div>
        ))}
        {form.rubric.length > 0 && (
          <p className="text-xs text-zinc-500">Criterion weights must total 100%.</p>
        )}
      </section>

      <section className="space-y-4 rounded-2xl border border-white/[0.07] bg-[#13161b] p-4">
        <h3 className="text-sm font-semibold text-zinc-100">Points policy</h3>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["participation", "Participation points"],
            ["submission", "Submission points"],
            ["defaultWinPoints", "Other winning points"],
          ].map(([key, label]) => (
            <EventFormField key={key} id={`points-${key}`} label={label} error={errors[`pointsPolicy.${key}`]}>
              <input
                id={`points-${key}`}
                type="number"
                min="0"
                className={FORM_CONTROL}
                value={form.pointsPolicy[key]}
                onChange={(event) => setField(`pointsPolicy.${key}`, Number(event.target.value))}
                disabled={locks.all}
              />
            </EventFormField>
          ))}
        </div>
        <div className="space-y-3">
          {form.pointsPolicy.placeAwards.map((award, index) => (
            <div key={`award-${index}`} className="grid gap-3 md:grid-cols-2">
              <EventFormField id={`award-rank-${index}`} label={`Place award ${index + 1} rank`}>
                <input
                  id={`award-rank-${index}`}
                  type="number"
                  min="1"
                  className={FORM_CONTROL}
                  value={award.rank}
                  onChange={(event) => changeAward(index, "rank", event.target.value)}
                  disabled={locks.all}
                />
              </EventFormField>
              <EventFormField id={`award-points-${index}`} label="Points">
                <input
                  id={`award-points-${index}`}
                  type="number"
                  min="0"
                  className={FORM_CONTROL}
                  value={award.points}
                  onChange={(event) => changeAward(index, "points", event.target.value)}
                  disabled={locks.all}
                />
              </EventFormField>
            </div>
          ))}
          {errors["pointsPolicy.placeAwards"] && (
            <p role="alert" className="text-xs text-red-300">{errors["pointsPolicy.placeAwards"]}</p>
          )}
        </div>
      </section>
    </div>
  );
}
