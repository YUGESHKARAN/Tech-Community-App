# Run prompt: BytesBase Events

Paste this at the start of each run. Change only the SCREEN line, and the screen section if it differs.

```text
Read event_context/EVENTS_CONTEXT.md first. Follow it for every rule in this run.
Read event_context/PROGRESS.md to see what is done and what is next.
If this run has visual work, also read event_context/UI_CONTEXT.md.

ROLE
Build ONE screen in the BytesBase Events feature. Work only on the screen named below. When you finish, stop, report, and wait for "proceed".

RUN TYPE: AUDIT
Do not write code. Read the files you will change, the backend contract, and the existing patterns. Report the file list, the patterns you will copy (with source files), the rules you will enforce, and any open questions.

SCREEN: 4. Create and edit event (see PROGRESS.md; the phase for this run is set by RUN TYPE)
Routes: /manage/events/new (create), /manage/events/:eventId/edit (edit)
Access: create is for admins only (the admin who creates the event becomes its owner). Edit is for the owner and co-organisers the owner has invited (organiser roles owner and co_organizer). Nobody else can see or use the edit page. Read the viewer's role from hooks/event/useEventsViewer.js (still mocked; the real role needs a backend field, see the Roles block in EVENTS_CONTEXT.md section 5). Hide the edit route and show a clear "not allowed" state for everyone else.

Layout: a stepper, one component per step in components/event/manage/:
1. Basics: title, tagline, category, overview, venue, poster upload (required on create; 16:9 preview).
2. Participation: individual | team; team size min and max when team; optional capacity.
3. Schedule: all schedule fields from the contract, with the model's ordering rules. teamFormationClosesAt only for team events.
4. Themes and scoring: themes (max 10); rubric criteria with weights summing to exactly 100; pointsPolicy.
5. Prizes, FAQs, support: prizes (rank, title, description, amount, currency default INR, sponsor); FAQs (max 20); support (contactEmail, chatUrl, links max 8, http(s) only); eligibility and rules as text.
6. Review: read-only summary, then Save. Create navigates to /events/:id. Edit sends only changed fields if the controller accepts it; otherwise the full object.

Editing locks: apply the update rules in EVENTS_CONTEXT.md section 5. Show each lock with a short reason.

Scope limits: no drafts. Keep form state in memory and warn on unsaved changes. Do not flip USE_MOCK.

END OF RUN: report in the format from EVENTS_CONTEXT.md section 8. Then wait.
```

## Later run types (same file, change the RUN TYPE and SCREEN lines)

- **BUILD**: after an audit is accepted. Build the screen against the mock API.
- **REAL API**: after a build is accepted. Add real methods behind `USE_MOCK`. Do not flip it.
- **DATA SWAP**: after the screen works end to end. Flip `USE_MOCK` for browse and detail, then remove `mockEvents.js` if nothing imports it.