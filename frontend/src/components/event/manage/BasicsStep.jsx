/* eslint-disable react/prop-types */

import EventFormField, { FORM_CONTROL } from "./EventFormField";

const CATEGORIES = [
  ["hackathon", "Hackathon"],
  ["innovation_challenge", "Innovation challenge"],
  ["startup_challenge", "Startup challenge"],
];

export default function BasicsStep({
  form,
  setField,
  errors,
  disabled,
  isCreate,
  coverFile,
  coverPreview,
  existingCover,
  setCoverFile,
}) {
  return (
    <div className="space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        <EventFormField id="event-title" label="Title" required error={errors.title}>
          <input
            id="event-title"
            className={FORM_CONTROL}
            value={form.title}
            maxLength={200}
            onChange={(event) => setField("title", event.target.value)}
            disabled={disabled}
            required
          />
        </EventFormField>
        <EventFormField id="event-category" label="Category" required error={errors.category}>
          <select
            id="event-category"
            className={FORM_CONTROL}
            value={form.category}
            onChange={(event) => setField("category", event.target.value)}
            disabled={disabled}
            required
          >
            {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </EventFormField>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <EventFormField id="event-tagline" label="Tagline" error={errors.tagline}>
          <input
            id="event-tagline"
            className={FORM_CONTROL}
            value={form.tagline}
            maxLength={200}
            onChange={(event) => setField("tagline", event.target.value)}
            disabled={disabled}
          />
        </EventFormField>
        <EventFormField id="event-venue" label="Venue" error={errors.venue}>
          <input
            id="event-venue"
            className={FORM_CONTROL}
            value={form.venue}
            maxLength={200}
            onChange={(event) => setField("venue", event.target.value)}
            disabled={disabled}
          />
        </EventFormField>
      </div>

      <EventFormField id="event-overview" label="Overview" required error={errors.overview}>
        <textarea
          id="event-overview"
          className={`${FORM_CONTROL} min-h-32`}
          value={form.overview}
          maxLength={5000}
          onChange={(event) => setField("overview", event.target.value)}
          disabled={disabled}
          required
        />
      </EventFormField>

      <EventFormField
        id="event-cover"
        label="Event poster"
        required={isCreate}
        error={errors.coverFile}
        hint="Upload a JPEG, PNG, or WebP image. The recommended display ratio is 16:9."
      >
        <input
          id="event-cover"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className={`${FORM_CONTROL} file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-1 file:text-xs`}
          onChange={(event) => setCoverFile(event.target.files?.[0] ?? null)}
          disabled={disabled}
          required={isCreate}
          aria-describedby={errors.coverFile ? "event-cover-error" : undefined}
        />
      </EventFormField>
      {(coverPreview || existingCover) && (
        <img
          src={coverPreview || existingCover}
          alt="Event poster preview"
          className="aspect-video w-full max-w-xl rounded-xl border border-white/10 object-cover"
        />
      )}
      {coverFile && (
        <p className="text-xs text-zinc-400">Selected: {coverFile.name}</p>
      )}

      <EventFormField id="event-eligibility" label="Eligibility" error={errors.eligibility}>
        <textarea
          id="event-eligibility"
          className={`${FORM_CONTROL} min-h-24`}
          value={form.eligibility}
          maxLength={3000}
          onChange={(event) => setField("eligibility", event.target.value)}
          disabled={disabled}
        />
      </EventFormField>

      <EventFormField id="event-rules" label="Rules" error={errors.rules}>
        <textarea
          id="event-rules"
          className={`${FORM_CONTROL} min-h-24`}
          value={form.rules}
          maxLength={10000}
          onChange={(event) => setField("rules", event.target.value)}
          disabled={disabled}
        />
      </EventFormField>
    </div>
  );
}
