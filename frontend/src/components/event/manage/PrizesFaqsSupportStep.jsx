/* eslint-disable react/prop-types */

import EventFormField, { FORM_CONTROL } from "./EventFormField";

const EMPTY_PRIZE = { rank: 1, title: "", description: "", amount: "", currency: "INR", sponsor: "" };
const EMPTY_FAQ = { question: "", answer: "" };
const EMPTY_LINK = { label: "", url: "" };

export default function PrizesFaqsSupportStep({ form, setField, errors, disabled }) {
  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-2xl border border-white/[0.07] bg-[#13161b] p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-zinc-100">Prizes</h3>
          <button
            type="button"
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/5 disabled:opacity-50"
            onClick={() => setField("prizes", [...form.prizes, { ...EMPTY_PRIZE, rank: form.prizes.length + 1 }])}
            disabled={disabled}
          >
            Add prize
          </button>
        </div>
        {errors.prizes && <p role="alert" className="text-xs text-red-300">{errors.prizes}</p>}
        {form.prizes.map((prize, index) => (
          <div key={`prize-${index}`} className="grid gap-3 md:grid-cols-2">
            <EventFormField id={`prize-title-${index}`} label={`Prize ${index + 1} title`} required error={errors[`prizes.${index}.title`]}>
              <input
                id={`prize-title-${index}`}
                className={FORM_CONTROL}
                maxLength={120}
                value={prize.title}
                onChange={(event) => setField(`prizes.${index}.title`, event.target.value)}
                disabled={disabled}
              />
            </EventFormField>
            <EventFormField id={`prize-rank-${index}`} label="Rank" required error={errors[`prizes.${index}.rank`]}>
              <input
                id={`prize-rank-${index}`}
                type="number"
                min="1"
                className={FORM_CONTROL}
                value={prize.rank}
                onChange={(event) => setField(`prizes.${index}.rank`, Number(event.target.value))}
                disabled={disabled}
              />
            </EventFormField>
            <EventFormField id={`prize-description-${index}`} label="Description" error={errors[`prizes.${index}.description`]}>
              <textarea
                id={`prize-description-${index}`}
                className={`${FORM_CONTROL} min-h-20`}
                maxLength={500}
                value={prize.description}
                onChange={(event) => setField(`prizes.${index}.description`, event.target.value)}
                disabled={disabled}
              />
            </EventFormField>
            <div className="grid grid-cols-2 gap-3">
              <EventFormField id={`prize-amount-${index}`} label="Amount" error={errors[`prizes.${index}.amount`]}>
                <input
                  id={`prize-amount-${index}`}
                  type="number"
                  min="0"
                  className={FORM_CONTROL}
                  value={prize.amount}
                  onChange={(event) => setField(`prizes.${index}.amount`, event.target.value)}
                  disabled={disabled}
                />
              </EventFormField>
              <EventFormField id={`prize-currency-${index}`} label="Currency">
                <input
                  id={`prize-currency-${index}`}
                  className={FORM_CONTROL}
                  maxLength={3}
                  value={prize.currency}
                  onChange={(event) => setField(`prizes.${index}.currency`, event.target.value.toUpperCase())}
                  disabled={disabled}
                />
              </EventFormField>
            </div>
            <EventFormField id={`prize-sponsor-${index}`} label="Sponsor" error={errors[`prizes.${index}.sponsor`]}>
              <input
                id={`prize-sponsor-${index}`}
                className={FORM_CONTROL}
                maxLength={120}
                value={prize.sponsor}
                onChange={(event) => setField(`prizes.${index}.sponsor`, event.target.value)}
                disabled={disabled}
              />
            </EventFormField>
            <button
              type="button"
              className="justify-self-start self-end rounded-lg px-2 py-2 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
              aria-label={`Remove prize ${index + 1}`}
              onClick={() => setField("prizes", form.prizes.filter((_, itemIndex) => itemIndex !== index))}
              disabled={disabled}
            >
              Remove prize
            </button>
          </div>
        ))}
      </section>

      <section className="space-y-4 rounded-2xl border border-white/[0.07] bg-[#13161b] p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-zinc-100">FAQs</h3>
          <button
            type="button"
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/5 disabled:opacity-50"
            onClick={() => setField("faqs", [...form.faqs, { ...EMPTY_FAQ }])}
            disabled={disabled}
          >
            Add FAQ
          </button>
        </div>
        {errors.faqs && <p role="alert" className="text-xs text-red-300">{errors.faqs}</p>}
        {form.faqs.map((faq, index) => (
          <div key={`faq-${index}`} className="grid gap-3">
            <EventFormField id={`faq-question-${index}`} label={`Question ${index + 1}`} error={errors[`faqs.${index}.question`]}>
              <input
                id={`faq-question-${index}`}
                className={FORM_CONTROL}
                maxLength={300}
                value={faq.question}
                onChange={(event) => setField(`faqs.${index}.question`, event.target.value)}
                disabled={disabled}
              />
            </EventFormField>
            <EventFormField id={`faq-answer-${index}`} label="Answer" error={errors[`faqs.${index}.answer`]}>
              <textarea
                id={`faq-answer-${index}`}
                className={`${FORM_CONTROL} min-h-20`}
                maxLength={2000}
                value={faq.answer}
                onChange={(event) => setField(`faqs.${index}.answer`, event.target.value)}
                disabled={disabled}
              />
            </EventFormField>
            <button
              type="button"
              className="justify-self-start rounded-lg px-2 py-2 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
              aria-label={`Remove FAQ ${index + 1}`}
              onClick={() => setField("faqs", form.faqs.filter((_, itemIndex) => itemIndex !== index))}
              disabled={disabled}
            >
              Remove FAQ
            </button>
          </div>
        ))}
      </section>

      <section className="space-y-4 rounded-2xl border border-white/[0.07] bg-[#13161b] p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-zinc-100">Support</h3>
          <button
            type="button"
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/5 disabled:opacity-50"
            onClick={() => setField("support.links", [...form.support.links, { ...EMPTY_LINK }])}
            disabled={disabled}
          >
            Add support link
          </button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <EventFormField id="support-email" label="Support email" error={errors["support.contactEmail"]}>
            <input
              id="support-email"
              type="email"
              className={FORM_CONTROL}
              value={form.support.contactEmail}
              onChange={(event) => setField("support.contactEmail", event.target.value)}
              disabled={disabled}
            />
          </EventFormField>
          <EventFormField id="support-chat-url" label="Chat URL" error={errors["support.chatUrl"]}>
            <input
              id="support-chat-url"
              type="url"
              className={FORM_CONTROL}
              value={form.support.chatUrl}
              onChange={(event) => setField("support.chatUrl", event.target.value)}
              disabled={disabled}
            />
          </EventFormField>
        </div>
        {errors["support.links"] && <p role="alert" className="text-xs text-red-300">{errors["support.links"]}</p>}
        {form.support.links.map((link, index) => (
          <div key={`support-link-${index}`} className="grid gap-3 md:grid-cols-2">
            <EventFormField id={`support-label-${index}`} label={`Link ${index + 1} label`} error={errors[`support.links.${index}.label`]}>
              <input
                id={`support-label-${index}`}
                className={FORM_CONTROL}
                maxLength={40}
                value={link.label}
                onChange={(event) => setField(`support.links.${index}.label`, event.target.value)}
                disabled={disabled}
              />
            </EventFormField>
            <EventFormField id={`support-url-${index}`} label="URL" error={errors[`support.links.${index}.url`]}>
              <input
                id={`support-url-${index}`}
                type="url"
                className={FORM_CONTROL}
                maxLength={300}
                value={link.url}
                onChange={(event) => setField(`support.links.${index}.url`, event.target.value)}
                disabled={disabled}
              />
            </EventFormField>
            <button
              type="button"
              className="justify-self-start rounded-lg px-2 py-2 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
              aria-label={`Remove support link ${index + 1}`}
              onClick={() => setField("support.links", form.support.links.filter((_, itemIndex) => itemIndex !== index))}
              disabled={disabled}
            >
              Remove link
            </button>
          </div>
        ))}
      </section>
    </div>
  );
}
