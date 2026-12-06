# BytesBase Events: Stable Context

Read this file at the start of every run. It holds the rules that apply to every event screen. The screen-specific task is in the run prompt. Progress is in `event_context/PROGRESS.md`. Visual rules are in `event_context/UI_CONTEXT.md`. Keep this file accurate: when a rule changes, update it here first.

## 1. Scope

Touch only these paths:

- `frontend/src/Pages/event/**`
- `frontend/src/components/event/**` (singular "event" is the current folder)
- `frontend/src/hooks/event/**`
- `frontend/src/api/eventsApi.js`
- `frontend/src/data/mockEvents.js`
- `frontend/src/utils/event/**`
- `models/events/**`, `controllers/events/**`, `routes/events.routes.js`, `utils/events/**` (backend only if a screen truly needs it; say so and ask first)

Do not touch:
- `frontend/src/components/events/` (legacy folder, ignore it)
- The shared NavBar, Footer, auth, or any non-event feature (communities, discussions, director pages)

If a change is needed outside scope, stop and ask.

## 2. Match the existing codebase

Before writing code, read these files and copy their patterns. Do not invent new ones.

- `CreateCommunity.jsx`, `EditCommunity.jsx`: create and edit form state, validation, submit, server errors, navigation after success.
- `api/eventsApi.js`: the API layer. It imports the shared axios instance from `../instances/Axiosinstances`. Do not create a second HTTP client, and do not add auth or tenant headers by hand.
- `hooks/useContributions.js` and `hooks/event/useEventDetail.js`: hook return shape `{ data, loading, error, busy, actions }`.
- Icons: `react-icons/tb` named imports only. Verify each name exists before using it. Known to exist: `TbBuilding`, `TbAward`, `TbUsers`, `TbCalendarEvent`, `TbMail`, `TbCheck`, `TbChevronDown`, `TbArrowsSort`, `TbFilter`, `TbMenu2`, `TbX`. `TbHandshake` does NOT exist.
- Layout: every event page is wrapped in `<EventsShell>` (`components/event/EventsShell.jsx`). Do not render the NavBar directly on event pages.

In the first report, name the existing file each new pattern was copied from. If a pattern does not exist in the codebase, say so and propose it before writing it.

## 3. Style

- React 18, React Router v6, Tailwind v3, framer-motion, react-icons/tb. No new dependencies without asking.
- Page background `#0f1216`. Cards: `rounded-2xl border border-white/[0.07] bg-[#13161b] p-5`.
- Accent: emerald-400 / emerald-500. Muted text: zinc-400 / zinc-500.
- Section labels: `text-[11px] font-semibold uppercase tracking-widest text-zinc-500`.
- Mobile-first: `px-3 md:px-4` gutter, no horizontal page scroll.
- Motion only through `utils/event/motion.js` (`fadeUpProps`, `revealProps`, `staggerContainer`, `staggerItem`, `EASE`, `DURATION`).
- Dates display in Asia/Kolkata. Helpers in `utils/event/eventUtils.js`: `fmtDay`, `getBadge`, `useNow`, `xpLabel`, `seatsLeft`.
- Poster images: `posterUrl(event)` in `utils/event/poster.js`. Upload keys: `events/{eventId}/{kind}/{uuid}.{ext}`.
- Visual work: read `event_context/UI_CONTEXT.md` for the design tokens, the existing components to reuse, and the gaps that need a proposal before building.

## 4. Data access

- Reads and writes go through `api/eventsApi.js`, which exports `eventsApi`. It is the mock object when `USE_MOCK` is true and the real object when false.
- Every new method goes into BOTH the mock and the real object, with the same name and return shape.
- Mock data must match the backend response shape. When the shape changes, update `mockEvents.js` and `enrich()` in `eventsApi.js` together.
- Pages never call axios directly. Hooks own loading, error, and busy state.
- Never invent endpoints. Read `routes/events.routes.js` and the controller for the exact path, method, and body. If an endpoint is missing, stop and report it.
- Do not flip `USE_MOCK` unless the run prompt says so.

## 5. Backend contract

Source of truth: `models/events/Event.js` and `controllers/events/eventController.js`. Re-read them each run; this summary can drift.

**Event fields (summary):** `title`, `slug` (unique per tenant), `tagline`, `venue`, `category` (`hackathon` | `innovation_challenge` | `startup_challenge`), `overview`, `themes` (max 10), `prizes` (rank, title, description, amount, currency default INR, sponsor), `faqs` (max 20), `support` (contactEmail, chatUrl, links max 8 with label and http(s) URL), `eligibility`, `rules`, `coverKey`, `capacity`, `participation` (`individual` | `team`), `rubric` (weights must sum to 100), `pointsPolicy`, `schedule`.

**Schedule fields:** `registrationOpensAt`, `registrationClosesAt`, `teamFormationClosesAt` (team only), `eventStartsAt`, `eventEndsAt`, `submissionDeadlineAt`, `judgingStartsAt`, `judgingEndsAt`, `resultsPublishAt`, `themeRevealAt`. The model enforces ordering. Copy those checks into the form.

**Status is computed from dates, never stored:** `upcoming`, `registration_open`, `registration_closed`, `live`, `judging`, `ended`, `cancelled` (cancelled is the only persisted override).

**Update rules (`updateEvent`):**
- Schedule is editable while status is `upcoming` or `registration_open`. Locked after registration closes.
- Participation type is editable only while status is `upcoming` or `registration_open` AND `counters.registrationCount` is 0.
- Themes lock once revealed, and so does `themeRevealAt`.
- Rubric locks when `rubricLockedAt` is set.
- Ended or cancelled events are read-only.
- The server's 409 message is the final check. Show it to the user.

**Create:** `createEvent` passes `prizes`, `support`, and other fields straight to the model.

**Text fields:** `tagline` and `venue` are optional trimmed strings, each at most 200 characters, with an empty-string default. They are accepted on create and update.

**Poster on create:** `POST /bytes/manage/events/cover-upload` reserves an event ID and presigns a cover upload without creating an event. The reservation belongs to the admin and expires after 24 hours. Upload to S3 using every returned `headers` value, then call `POST /bytes/manage/events` once with `_id` and `coverKey`. Creation checks the object and atomically consumes the reservation with the event write. On edit, use the existing event upload endpoint, then PATCH `coverKey`. Created covers are tagged pending, then committed; a protected daily reconciliation retries failed tag changes. The seven-day pending-only lifecycle rule must remain disabled until production transaction support, reconciliation and alerting are verified. Do not expire all cover keys or add a draft state.

The create response includes `coverTagPending`; when true, the event was created and the tag will be retried, so do not submit the event again. The upload requires S3 CORS to permit the returned `Content-Type`, `If-None-Match`, and `x-amz-tagging` headers. Reconciliation requires Vercel's `CRON_SECRET` and a secret `EVENT_COVER_HEALTHCHECK_URL` for Healthchecks.io, with a daily schedule and a configured alert recipient. Verify both successful and failed/missed runs before considering lifecycle activation.

**Reconciler deployment preparation:**
- `CRON_SECRET`: a strong secret configured in Vercel; Vercel sends it as the Bearer token on scheduled requests. Do not commit or log it.
- `EVENT_COVER_HEALTHCHECK_URL`: the secret HTTPS ping URL from Healthchecks.io, on `hc-ping.com`, for the corresponding environment. Configure its daily schedule and alert recipient separately; do not commit or log the URL.
- `backend/vercel.json` schedules `/bytes/manage/events/cover-reconcile` at `0 0 * * *` (daily at 00:00 UTC). Vercel Cron targets production deployments; preview checks must invoke the endpoint manually.
- Proposed preview check, only after approval: isolate the preview with a non-production replica set, S3 bucket and credentials, plus a separate test Healthchecks.io check. Confirm unauthenticated requests return 401, then call with the preview Bearer secret and verify an expected 200, committed test-object tag, cleared retry marker and test heartbeat. Induce a controlled test failure to verify the failure alert, and verify missed-run alerting independently. Never use production data or the production heartbeat for preview tests.
- Production `hello` was reported to have a `setName`, establishing a replica-set topology in principle; production transaction writes have not been tested and must not be used for testing. Do not deploy or enable the lifecycle rule without approval.

**Drafts:** there is no draft state. Publishing is immediate. Do not add drafts, `localStorage` drafts, or a "save draft" button.

**Roles (who can edit an event):**
- **Admin** creates events (`requireAdmin` plus a controller check). The admin who creates an event becomes its `owner`.
- **Owner** (the creating admin) can add and remove co-organisers.
- **Co-organiser** (`co_organizer`) is invited by the owner. Co-organisers and the owner can edit the event.
- Nobody else can edit an event. Other admins and other users get a 403 from the server.
- Note: the server currently lets co-organisers do more than edit: cancel the event, manage judges, media, event partners, and publish results. Check this against the product rule before building those screens.
- `getEvent` returns `event.viewerOrganizerRole` (`owner`, `co_organizer`, or null). Do not guess it from `isOrganizer` alone. The caller-only `GET /events/me/role` endpoint returns `{ role, impersonating }`, and `useEventsViewer` calls it. Do not use `GET /blog/author/:email` for Screen 4. Server authorization remains authoritative.

**Capacity:** expose only `capacity.maxParticipants`. `capacity.maxTeams` is validated by the model but is not enforced during team creation.

## 6. Build rules

- Minimal changes in the existing structure. Prefer new files over rewriting shared ones.
- Read every file in full before changing it. Never overwrite a file you have not read in this session.
- Every field has a visible label, an inline error, and a keyboard-accessible control.
- Show loading, error, and empty states. Disable submit while saving. Show server errors via `apiError` from `eventsApi.js`.
- No placeholder text, TODO comments, or fake success paths left behind.
- Do not claim browser verification. Run the project's build and lint and report the results.
- Ask before acting when a question changes behaviour. Otherwise state the default and continue.

## 7. Progress

Progress lives in `event_context/PROGRESS.md`, not in this file. It tracks each screen through the phases (audit, build with mock, real API, data swap) and lists the features done and to build.

At the end of each accepted run, update `PROGRESS.md`: the phase status for the screen, and the feature checkboxes. Screen numbers in `PROGRESS.md` are the build order.

Data swap (after the create and edit screen is accepted): flip `USE_MOCK` to false for browse and detail, then remove `mockEvents.js` once nothing imports it. Record this as its own phase in `PROGRESS.md`.

## 8. Report format (end of every run)

- Files created and changed, with full paths
- Existing files each pattern was copied from
- What the screen does and which rules it enforces
- What was verified (build, lint) and what was not
- Open questions and assumptions
- Status-table row updated: yes or no

Then stop and wait for "proceed".