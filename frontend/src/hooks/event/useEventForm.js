import { useCallback, useEffect, useMemo, useState } from "react";
import { apiError, eventsApi } from "../../api/eventsApi";
import useEventsViewer from "./useEventsViewer";

const EMPTY_FORM = {
  title: "",
  tagline: "",
  venue: "",
  overview: "",
  category: "hackathon",
  participation: { type: "individual", teamSize: { min: 1, max: 1 } },
  capacity: { maxParticipants: null },
  schedule: {
    registrationOpensAt: "",
    registrationClosesAt: "",
    teamFormationClosesAt: "",
    eventStartsAt: "",
    eventEndsAt: "",
    submissionDeadlineAt: "",
    judgingStartsAt: "",
    judgingEndsAt: "",
    resultsPublishAt: "",
    themeRevealAt: "",
  },
  themes: [],
  prizes: [],
  eligibility: "",
  rules: "",
  faqs: [],
  support: { contactEmail: "", chatUrl: "", links: [] },
  rubric: [],
  pointsPolicy: {
    participation: 10,
    submission: 20,
    placeAwards: [
      { rank: 1, points: 100 },
      { rank: 2, points: 70 },
      { rank: 3, points: 50 },
    ],
    defaultWinPoints: 20,
  },
};

const REQUIRED_DATES = [
  "registrationOpensAt",
  "registrationClosesAt",
  "eventStartsAt",
  "eventEndsAt",
  "submissionDeadlineAt",
  "judgingStartsAt",
  "judgingEndsAt",
  "resultsPublishAt",
];

const CATEGORY_VALUES = new Set(["hackathon", "innovation_challenge", "startup_challenge"]);
const COVER_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const toDateTimeInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const fromEvent = (event) => ({
  ...EMPTY_FORM,
  title: event.title ?? "",
  tagline: event.tagline ?? "",
  venue: event.venue ?? "",
  overview: event.overview ?? "",
  category: event.category ?? "hackathon",
  participation: {
    type: event.participation?.type ?? "individual",
    teamSize: {
      min: event.participation?.teamSize?.min ?? 1,
      max: event.participation?.teamSize?.max ?? 1,
    },
  },
  capacity: { maxParticipants: event.capacity?.maxParticipants ?? null },
  schedule: Object.fromEntries(
    Object.keys(EMPTY_FORM.schedule).map((key) => [
      key,
      toDateTimeInput(event.schedule?.[key] ?? (key === "themeRevealAt" ? event.themeRevealAt : null)),
    ])
  ),
  themes: [...(event.themes ?? [])],
  prizes: (event.prizes ?? []).map((prize) => ({ ...prize, amount: prize.amount ?? "" })),
  eligibility: event.eligibility ?? "",
  rules: event.rules ?? "",
  faqs: (event.faqs ?? []).map((faq) => ({ ...faq })),
  support: {
    contactEmail: event.support?.contactEmail ?? "",
    chatUrl: event.support?.chatUrl ?? "",
    links: (event.support?.links ?? []).map((link) => ({ ...link })),
  },
  rubric: (event.rubric ?? []).map((criterion) => ({ ...criterion })),
  pointsPolicy: {
    ...EMPTY_FORM.pointsPolicy,
    ...event.pointsPolicy,
    placeAwards: (event.pointsPolicy?.placeAwards ?? EMPTY_FORM.pointsPolicy.placeAwards)
      .map((award) => ({ ...award })),
  },
});

const setAtPath = (value, path, nextValue) => {
  const [head, ...tail] = path.split(".");
  const key = Array.isArray(value) ? Number(head) : head;
  const copy = Array.isArray(value) ? [...value] : { ...value };
  if (tail.length === 0) {
    copy[key] = nextValue;
  } else {
    copy[key] = setAtPath(value?.[key] ?? (Number.isNaN(Number(tail[0])) ? {} : []), tail.join("."), nextValue);
  }
  return copy;
};

const dateValue = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const validateForm = (form, coverFile, isCreate, locks) => {
  const errors = {};
  const add = (field, message) => { errors[field] = message; };
  const isLockedEdit = Boolean(locks) && !isCreate;

  if (!form.title.trim()) add("title", "Title is required.");
  if (form.title.trim().length > 200) add("title", "Title must be 200 characters or fewer.");
  if (!(isLockedEdit && locks.all)) {
    if (form.tagline.trim().length > 200) add("tagline", "Tagline must be 200 characters or fewer.");
    if (form.venue.trim().length > 200) add("venue", "Venue must be 200 characters or fewer.");
    if (!CATEGORY_VALUES.has(form.category)) add("category", "Choose a valid event category.");
  }
  if (!form.overview.trim()) add("overview", "Overview is required.");
  if (form.overview.length > 5000) add("overview", "Overview must be 5,000 characters or fewer.");
  if (isLockedEdit && locks.all) return errors;

  if (form.eligibility.length > 3000) add("eligibility", "Eligibility must be 3,000 characters or fewer.");
  if (form.rules.length > 10000) add("rules", "Rules must be 10,000 characters or fewer.");

  if (!(isLockedEdit && locks.participation)) {
    if (!["individual", "team"].includes(form.participation.type)) {
      add("participation.type", "Choose individual or team participation.");
    }
    if (form.participation.type === "team") {
      const min = Number(form.participation.teamSize.min);
      const max = Number(form.participation.teamSize.max);
      if (!Number.isFinite(min) || min < 1) add("participation.teamSize.min", "Minimum team size must be at least 1.");
      if (!Number.isFinite(max) || max < min) add("participation.teamSize.max", "Maximum team size must be at least the minimum.");
    }
  }
  if (
    form.capacity.maxParticipants !== null &&
    (!Number.isFinite(Number(form.capacity.maxParticipants)) || Number(form.capacity.maxParticipants) < 1)
  ) {
    add("capacity.maxParticipants", "Capacity must be at least 1 or left empty.");
  }

  const dates = {};
  if (!(isLockedEdit && locks.schedule)) {
    for (const key of REQUIRED_DATES) {
      dates[key] = dateValue(form.schedule[key]);
      if (!dates[key]) add(`schedule.${key}`, "Enter a valid date and time.");
    }
    const ordered = (earlier, later) => dates[earlier] && dates[later] && dates[earlier] <= dates[later];
    if (dates.registrationOpensAt && dates.registrationClosesAt &&
        dates.registrationOpensAt >= dates.registrationClosesAt) {
      add("schedule.registrationClosesAt", "Registration must close after it opens.");
    }
    if (!ordered("registrationClosesAt", "eventStartsAt")) {
      add("schedule.eventStartsAt", "The event must start at or after registration closes.");
    }
    if (form.schedule.teamFormationClosesAt) {
      const teamDeadline = dateValue(form.schedule.teamFormationClosesAt);
      if (!teamDeadline) add("schedule.teamFormationClosesAt", "Enter a valid date and time.");
      else if (dates.eventStartsAt && teamDeadline > dates.eventStartsAt) {
        add("schedule.teamFormationClosesAt", "Team formation must close on or before the event starts.");
      }
    }
    if (dates.eventStartsAt && dates.eventEndsAt && dates.eventStartsAt >= dates.eventEndsAt) {
      add("schedule.eventEndsAt", "The event must end after it starts.");
    }
    if (!ordered("eventStartsAt", "submissionDeadlineAt")) {
      add("schedule.submissionDeadlineAt", "Submissions must close at or after the event starts.");
    }
    if (!ordered("submissionDeadlineAt", "judgingStartsAt")) {
      add("schedule.judgingStartsAt", "Judging must start at or after the submission deadline.");
    }
    if (dates.judgingStartsAt && dates.judgingEndsAt && dates.judgingStartsAt >= dates.judgingEndsAt) {
      add("schedule.judgingEndsAt", "Judging must end after it starts.");
    }
    if (!ordered("judgingEndsAt", "resultsPublishAt")) {
      add("schedule.resultsPublishAt", "Results must publish at or after judging ends.");
    }
  }
  if (!(isLockedEdit && (locks.schedule || locks.themes)) && form.schedule.themeRevealAt) {
    const revealAt = dateValue(form.schedule.themeRevealAt);
    if (!revealAt) add("schedule.themeRevealAt", "Enter a valid date and time.");
    else if (dates.eventStartsAt && revealAt > dates.eventStartsAt) {
      add("schedule.themeRevealAt", "Themes must reveal on or before the event starts.");
    }
  }

  if (!(isLockedEdit && locks.themes) && form.themes.length > 10) {
    add("themes", "Add no more than 10 themes.");
  }
  if (form.prizes.length > 0) {
    form.prizes.forEach((prize, index) => {
      if (!prize.title.trim()) add(`prizes.${index}.title`, "Prize title is required.");
      if (prize.title.trim().length > 120) add(`prizes.${index}.title`, "Prize title must be 120 characters or fewer.");
      if (!Number.isFinite(Number(prize.rank)) || Number(prize.rank) < 1) {
        add(`prizes.${index}.rank`, "Rank must be at least 1.");
      }
      if ((prize.description ?? "").length > 500) add(`prizes.${index}.description`, "Description must be 500 characters or fewer.");
      if ((prize.amount ?? "") !== "" && Number(prize.amount) < 0) add(`prizes.${index}.amount`, "Amount cannot be negative.");
      if ((prize.currency ?? "").length > 3) add(`prizes.${index}.currency`, "Currency must be at most 3 characters.");
      if ((prize.sponsor ?? "").length > 120) add(`prizes.${index}.sponsor`, "Sponsor must be at most 120 characters.");
    });
  }
  if (form.faqs.length > 20) add("faqs", "Add no more than 20 FAQs.");
  form.faqs.forEach((faq, index) => {
    if (!faq.question.trim()) add(`faqs.${index}.question`, "Question is required.");
    if (faq.question.length > 300) add(`faqs.${index}.question`, "Question must be 300 characters or fewer.");
    if (!faq.answer.trim()) add(`faqs.${index}.answer`, "Answer is required.");
    if (faq.answer.length > 2000) add(`faqs.${index}.answer`, "Answer must be 2,000 characters or fewer.");
  });
  if (form.support.links.length > 8) add("support.links", "Add no more than 8 support links.");
  if (form.support.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.support.contactEmail)) {
    add("support.contactEmail", "Enter a valid email address.");
  }
  for (const [field, value] of [["chatUrl", form.support.chatUrl]]) {
    if (value) {
      try {
        const url = new URL(value);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error("protocol");
      } catch {
        add(`support.${field}`, "Enter a valid http or https URL.");
      }
    }
  }
  form.support.links.forEach((link, index) => {
    if (!link.label.trim()) add(`support.links.${index}.label`, "Link label is required.");
    if (link.label.length > 40) add(`support.links.${index}.label`, "Link label must be 40 characters or fewer.");
    if (!link.url.trim()) add(`support.links.${index}.url`, "Link URL is required.");
    else {
      try {
        const url = new URL(link.url);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error("protocol");
      } catch {
        add(`support.links.${index}.url`, "Enter a valid http or https URL.");
      }
    }
    if (link.url.length > 300) add(`support.links.${index}.url`, "URL must be 300 characters or fewer.");
  });

  if (!(isLockedEdit && locks.rubric) && form.rubric.length > 0) {
    const keys = form.rubric.map((criterion) => criterion.key.trim().toLowerCase());
    if (new Set(keys).size !== keys.length) add("rubric", "Criterion keys must be unique.");
    form.rubric.forEach((criterion, index) => {
      if (!criterion.key.trim()) add(`rubric.${index}.key`, "Criterion key is required.");
      if (criterion.key.length > 40) add(`rubric.${index}.key`, "Key must be 40 characters or fewer.");
      if (!criterion.label.trim()) add(`rubric.${index}.label`, "Criterion label is required.");
      if (criterion.label.length > 120) add(`rubric.${index}.label`, "Label must be 120 characters or fewer.");
      if (!Number.isFinite(Number(criterion.weight)) || Number(criterion.weight) < 1 || Number(criterion.weight) > 100) {
        add(`rubric.${index}.weight`, "Weight must be from 1 to 100.");
      }
    });
    const total = form.rubric.reduce((sum, criterion) => sum + Number(criterion.weight || 0), 0);
    if (total !== 100) add("rubric", `Rubric weights must total 100% (currently ${total}%).`);
  }
  for (const field of ["participation", "submission", "defaultWinPoints"]) {
    if (!Number.isFinite(Number(form.pointsPolicy[field])) || Number(form.pointsPolicy[field]) < 0) {
      add(`pointsPolicy.${field}`, "Points must be zero or greater.");
    }
  }
  const ranks = form.pointsPolicy.placeAwards.map((award) => Number(award.rank));
  if (new Set(ranks).size !== ranks.length) add("pointsPolicy.placeAwards", "Place award ranks must be unique.");
  form.pointsPolicy.placeAwards.forEach((award, index) => {
    if (!Number.isFinite(Number(award.rank)) || Number(award.rank) < 1) {
      add(`pointsPolicy.placeAwards.${index}.rank`, "Rank must be at least 1.");
    }
    if (!Number.isFinite(Number(award.points)) || Number(award.points) < 0) {
      add(`pointsPolicy.placeAwards.${index}.points`, "Points must be zero or greater.");
    }
  });

  if (coverFile && !COVER_TYPES.has(coverFile.type)) {
    add("coverFile", "Choose a JPEG, PNG, or WebP image.");
  } else if (isCreate && !coverFile) {
    add("coverFile", "An event poster is required.");
  }
  return errors;
};

const toPayload = (form) => {
  const schedule = Object.fromEntries(
    Object.entries(form.schedule)
      .filter(([, value]) => value)
      .map(([key, value]) => [key, new Date(value).toISOString()])
  );
  for (const key of ["teamFormationClosesAt"]) {
    if (!form.schedule[key]) schedule[key] = null;
  }
  const participation = {
    type: form.participation.type,
    teamSize: form.participation.type === "team"
      ? { min: Number(form.participation.teamSize.min), max: Number(form.participation.teamSize.max) }
      : { min: 1, max: 1 },
  };
  return {
    title: form.title.trim(),
    tagline: form.tagline.trim(),
    venue: form.venue.trim(),
    overview: form.overview.trim(),
    category: form.category,
    participation,
    capacity: { maxParticipants: form.capacity.maxParticipants ?? null },
    schedule,
    themes: form.themes.map((theme) => theme.trim()),
    prizes: form.prizes.map((prize) => ({
      rank: Number(prize.rank),
      title: prize.title.trim(),
      description: (prize.description ?? "").trim(),
      amount: prize.amount === "" ? null : Number(prize.amount),
      currency: (prize.currency || "INR").trim().toUpperCase(),
      sponsor: (prize.sponsor ?? "").trim(),
    })),
    eligibility: form.eligibility.trim(),
    rules: form.rules.trim(),
    faqs: form.faqs.map((faq) => ({ question: faq.question.trim(), answer: faq.answer.trim() })),
    support: {
      contactEmail: form.support.contactEmail.trim() || null,
      chatUrl: form.support.chatUrl.trim() || null,
      links: form.support.links.map((link) => ({ label: link.label.trim(), url: link.url.trim() })),
    },
    rubric: form.rubric.map((criterion) => ({
      key: criterion.key.trim().toLowerCase(),
      label: criterion.label.trim(),
      weight: Number(criterion.weight),
    })),
    pointsPolicy: {
      participation: Number(form.pointsPolicy.participation),
      submission: Number(form.pointsPolicy.submission),
      placeAwards: form.pointsPolicy.placeAwards.map((award) => ({
        rank: Number(award.rank),
        points: Number(award.points),
      })),
      defaultWinPoints: Number(form.pointsPolicy.defaultWinPoints),
    },
  };
};

export default function useEventForm(mode, eventId) {
  const viewer = useEventsViewer();
  const [event, setEvent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [coverFile, setCoverFile] = useState(null);
  const [eventLoading, setEventLoading] = useState(mode === "edit");
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (mode !== "edit" || !eventId) return undefined;
    let active = true;
    eventsApi.getEvent(eventId)
      .then(({ event: loadedEvent }) => {
        if (active) {
          setEvent(loadedEvent);
          setForm(fromEvent(loadedEvent));
          setEventLoading(false);
          setLoadError(null);
        }
      })
      .catch((error) => {
        if (active) {
          setEventLoading(false);
          setLoadError(apiError(error));
        }
      });
    return () => { active = false; };
  }, [eventId, mode]);

  const locks = useMemo(() => {
    const status = event?.status;
    const all = status === "ended" || status === "cancelled";
    return {
      all,
      schedule: mode === "edit" && !["upcoming", "registration_open"].includes(status),
      participation:
        mode === "edit" &&
        (!["upcoming", "registration_open"].includes(status) || (event?.counters?.registrationCount ?? 0) > 0),
      themes: mode === "edit" && Boolean(event?.themesRevealed),
      rubric: mode === "edit" && Boolean(event?.rubricLockedAt),
    };
  }, [event, mode]);

  const setField = useCallback((path, value) => {
    setForm((current) => setAtPath(current, path, value));
    setErrors((current) => {
      const next = { ...current };
      delete next[path];
      return next;
    });
    setFormError(null);
  }, []);

  const accessLoading = mode === "create" ? viewer.loading : eventLoading;
  const allowed = mode === "create"
    ? !viewer.loading && !viewer.error && viewer.role === "admin" && !viewer.impersonating
    : Boolean(event && ["owner", "co_organizer"].includes(event.viewerOrganizerRole));

  const validate = useCallback(() => {
    const nextErrors = validateForm(form, coverFile, mode === "create", locks);
    setErrors(nextErrors);
    return nextErrors;
  }, [coverFile, form, locks, mode]);

  const submit = useCallback(async () => {
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) return null;
    if (locks.all) {
      setFormError(`Event is ${event.status} and cannot be edited.`);
      return null;
    }

    setBusy(true);
    setFormError(null);
    try {
      const payload = toPayload(form);
      if (mode === "create") {
        const reservation = await eventsApi.createCoverUpload(coverFile.type);
        await eventsApi.uploadPresignedFile(reservation.uploadUrl, coverFile, reservation.headers);
        const result = await eventsApi.createEvent({
          ...payload,
          _id: reservation.eventId,
          coverKey: reservation.key,
        });
        return result.event?._id ?? reservation.eventId;
      }

      const patch = { ...payload };
      if (locks.schedule) delete patch.schedule;
      else if (locks.themes) delete patch.schedule.themeRevealAt;
      if (locks.participation) delete patch.participation;
      if (locks.themes) delete patch.themes;
      if (locks.rubric) delete patch.rubric;
      if (coverFile) {
        const upload = await eventsApi.createEventUpload(eventId, "cover", coverFile.type);
        await eventsApi.uploadPresignedFile(upload.uploadUrl, coverFile, { "Content-Type": coverFile.type });
        patch.coverKey = upload.key;
      }
      await eventsApi.updateEvent(eventId, patch);
      return eventId;
    } catch (error) {
      setFormError(apiError(error));
      return null;
    } finally {
      setBusy(false);
    }
  }, [coverFile, event, eventId, form, locks, mode, validate]);

  return {
    event,
    form,
    setField,
    coverFile,
    setCoverFile,
    errors,
    formError,
    loadError: loadError || (mode === "create" ? viewer.error : null),
    busy,
    accessLoading,
    allowed,
    locks,
    validate,
    submit,
    isCreate: mode === "create",
    eventLoading,
  };
}
