# BytesBase Events: Progress Tracker

Last updated: 2026-12-05. Update this file at the end of every accepted run.

Status values: **Done**, **In progress**, **To build**, **Blocked** (with reason).

## Phases

Each screen goes through these phases in order. A phase starts only after the previous one is accepted.

| Phase | What it means |
|---|---|
| A. Audit | Read the files, backend contract, and patterns. No code. |
| B. Build (mock) | Build the screen against the mock API. |
| C. Real API | Add real API methods behind `USE_MOCK`. Flag stays off. |
| D. Data swap | Flip `USE_MOCK` for the screen and check against real data. |

## Screen summary

| # | Screen | Route(s) | A. Audit | B. Build (mock) | C. Real API | D. Data swap |
|---|---|---|---|---|---|---|
| 0 | Backend (schema, controllers, routes) | n/a | Done (confirmed by you; not re-audited here) | Done | Done | n/a |
| 1 | Event browse | `/events` | Done | Done | To build | To build |
| 2 | Event detail | `/events/:eventId` | Done | Done | To build | To build |
| 3 | Events shell and sidebar | all `/events/*` | Done | Done | n/a (layout only) | n/a |
| 4 | Create and edit event | `/manage/events/new`, `/manage/events/:eventId/edit` | Done | To build | To build | To build |
| 5 | My events, teams, invites, past | `/events/my/*` | To build | To build (placeholder only) | To build | To build |
| 6 | Submission form | `/events/:eventId/submission` | To build | To build | To build | To build |
| 7 | Results page | `/events/:eventId/results` | To build | To build | To build | To build |
| 8 | Judging console and judge entry | `/events/judging`, judge token link | To build | To build | To build | To build |
| 9 | Manage event (tabs) | `/manage/events/:eventId` | To build | To build | To build | To build |
| 10 | Manage partners | `/manage/partners` | To build | To build | To build | To build |

Screen numbers are the build order. Screen 4 is next and is the first screen that writes data.

## Feature checklist

### 1. Event browse (`/events`)
- [x] Hero with featured carousel (autoplay, pause on hover, swipe, dots)
- [x] Search (titles, taglines, organiser, category, themes after reveal)
- [x] Category tabs (desktop pills, mobile dropdown)
- [x] Sort (cycles: soonest, latest, XP, A–Z)
- [x] Filters (status, participation, date range) with count and reset
- [x] Event cards (16:9 poster, status badge, XP)
- [x] Loading skeleton, error alert, empty state with clear action
- [x] Motion (page fade, staggered cards)
- [ ] Real data (phase C and D)

### 2. Event detail (`/events/:eventId`)
- [x] Split hero with faint emerald tech grid and 16:9 poster
- [x] Sticky section tabs with scroll-spy, offset measured from the navbar
- [x] Sections: Winners (after results), Overview, Schedule, Themes (hidden until reveal), Judging, Prizes, Partners, Eligibility, Rules, FAQs, Support
- [x] Prize cards with amount and sponsor
- [x] Partner cards with tier badges
- [x] Support card with email and links
- [x] Sticky stats card (team size, total prizes, registrations, seats, dates, venue)
- [x] Action panel (register, withdraw, team panel, next-step links)
- [x] Mobile sticky bottom bar with the primary action
- [ ] Real data (phase C and D)
- [ ] Register, withdraw, and team actions against the real API (phase C)

### 3. Events shell and sidebar
- [x] Uses the shared NavBar and Footer
- [x] Desktop sidebar (Events, My events, Judging and results, Organiser)
- [x] Mobile drawer (backdrop, Escape to close, scroll lock)
- [ ] Sidebar links for pages not yet built are placeholders

### 4. Create and edit event (next)
- [ ] Stepper: Basics, Participation, Schedule, Themes and scoring, Prizes/FAQs/support, Review
- [ ] Poster upload (required on create)
- [ ] Field validation mirrors the model and controller
- [ ] Editing locks (schedule, participation, themes, rubric, ended or cancelled) with reasons
- [ ] Server 409 messages shown to the user
- [ ] Create navigates to `/events/:id`; edit saves changes
- [ ] Organiser and admin access check

### 5. My events, teams, invites, past
- [ ] My events (registrations)
- [ ] My teams (with team detail)
- [ ] My invites (accept, decline)
- [ ] Past events
- [ ] Backend endpoints: confirm they exist before phase C

### 6. Submission form
- [ ] Project fields (repo, demo, summary, optional deck PDF)
- [ ] Locked once submissions close
- [ ] Only team lead can submit when the team is locked

### 7. Results page
- [ ] Ranked list with team, prize, score
- [ ] Shown only after results are published

### 8. Judging console and judge entry
- [ ] Judge entry from the email link (token)
- [ ] Queue of submissions and scoring against the rubric
- [ ] Scores saved as draft, then submitted

### 9. Manage event (tabs)
- [ ] Overview, Schedule, Submissions, Judges, Partners, Media, Results
- [ ] Publish results action (backend already enforces timing)

### 10. Manage partners
- [ ] List and add partners
- [ ] Tier assignment and ordering

## Backend prerequisites

These must be done, as separate backend steps, before Screen 4 can save. Mark each done when it is in the codebase.

- [x] **P1. Viewer organiser role:** `getEvent` returns response-only `event.viewerOrganizerRole` (`owner` | `co_organizer` | null).
- [x] **P2. Viewer admin flag:** approved caller-only `GET /bytes/manage/events/me/role` returns `{ role, impersonating }` (commit `ceb391139ac2050e98fa481a40167f790837e421`). Do not use `GET /blog/author/:email`.
- [x] **P3. Event text fields:** optional `tagline` and `venue` are trimmed strings with a 200-character maximum and empty defaults in the model, create, and update.
- [ ] **P4. Cover on create (in progress):** the admin-only upload endpoint returns `{ eventId, uploadUrl, key, headers }` and stores a 24-hour reservation. Send the returned headers with the S3 PUT, then create using the ID and key. A transaction consumes the reservation; pending-to-committed tagging has a daily protected retry. The user reports production `hello` returned a `setName`, so replica-set transaction support is satisfied in principle; no production write test was performed. Deployment still requires approval. Configure and verify the cron secret, Healthchecks.io alerting, S3 CORS and real S3 behavior before enabling the seven-day pending-only lifecycle rule.
- [x] **P5. Cover on edit:** use existing `createUpload` (`kind: cover`), then PATCH `coverKey`; the server checks the event prefix and S3 object.

Use the existing `getSignedUrl`, `PutObjectCommand`, and `HeadObjectCommand` in `controllers/events/mediaController.js`.

## Known issues and open items

- **Navbar offset:** the tab bar's sticky offset is measured from the first `<header>` outside the events main area. Confirm it works with `ui/NavBar`.
- **Mobile toolbar:** `EventsShell` has a sticky "Events" toolbar on mobile that may overlap the navbar or the tab bar. Decision pending.
- **Utilities path:** the event components import `utils/event/eventUtils`, but that file is not in the outputs folder. Confirm it exists in the project.
- **Possibly unused components:** `EventsNavbar`, `EventsLayout`, `EventsFooter`, `EventKeyInfo`, `EventPrizePool`, `EventBanner`. Confirm, then remove if unused.
- **Legacy folder:** `components/events/` duplicates the event components. Remove after screen 4 is accepted.
- **Roles:** `useEventsViewer` is mocked. Screen 4 needs the approved caller-only role endpoint and `event.viewerOrganizerRole`; judging permissions still need a real source.
- **Team capacity:** expose only `maxParticipants`; `maxTeams` is stored and validated but not enforced during team creation.