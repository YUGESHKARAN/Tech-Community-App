/* eslint-disable react/prop-types */

const formatDate = (value) => value ? new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "Not set";

export default function ReviewStep({ form, coverPreview, existingCover, errors }) {
  const schedule = form.schedule;
  const reviewRows = [
    ["Category", form.category.replaceAll("_", " ")],
    ["Participation", form.participation.type],
    ["Maximum participants", form.capacity.maxParticipants ?? "Unlimited"],
    ["Registration opens", formatDate(schedule.registrationOpensAt)],
    ["Registration closes", formatDate(schedule.registrationClosesAt)],
    ["Event starts", formatDate(schedule.eventStartsAt)],
    ["Event ends", formatDate(schedule.eventEndsAt)],
    ["Submission deadline", formatDate(schedule.submissionDeadlineAt)],
    ["Judging", `${formatDate(schedule.judgingStartsAt)} – ${formatDate(schedule.judgingEndsAt)}`],
    ["Themes", form.themes.length ? form.themes.join(", ") : "No themes"],
    ["Prizes", form.prizes.length],
    ["FAQs", form.faqs.length],
  ];

  return (
    <div className="space-y-5">
      {errors.coverFile && <p role="alert" className="text-xs text-red-300">{errors.coverFile}</p>}
      <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#13161b]">
        {(coverPreview || existingCover) && (
          <img
            src={coverPreview || existingCover}
            alt="Event poster preview"
            className="aspect-video w-full object-cover"
          />
        )}
        <div className="space-y-2 p-5">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">Event review</p>
          <h2 className="text-xl font-bold text-zinc-100">{form.title || "Untitled event"}</h2>
          {form.tagline && <p className="text-sm text-zinc-400">{form.tagline}</p>}
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">{form.overview || "No overview added."}</p>
        </div>
      </div>
      <dl className="grid gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.07] sm:grid-cols-2">
        {reviewRows.map(([label, value]) => (
          <div key={label} className="bg-[#13161b] p-4">
            <dt className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">{label}</dt>
            <dd className="mt-1 text-sm text-zinc-200">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
