# UI context

All UI work happens in the existing React frontend repository (tasks marked `CROSS-REPO` in the phase specs). This file defines what to build and how it must look and behave. Where the existing app already defines a token or component that conflicts with this file, stop and ask. Do not guess which wins.

Quality bar: premium and production-grade, in the same register as the rest of the platform. Never "vibe coded".

## 1. Surfaces

| Surface | Used by | Theme | Phase |
|---|---|---|---|
| Support chat widget (chat, draft card, similar tickets, My tickets view, escalation banner) | all roles | AI surface (violet) | 1 and 2 |
| Admin ticket queue and ticket detail | `admin` | Platform theme (emerald) | 2 |
| Notification bell and list | `admin`, `director` | Platform theme (emerald) | 3 |
| Document management screens | `admin` (own tenant), `director` | Platform theme (emerald) | 3 |

## 2. Theme tokens

The Support console uses the custom properties on `.support-surface` below; the other surfaces retain the platform tokens in the following table. No `dark:` variants: the app is dark-only.

| Support token | Value | Support token | Value |
|---|---|---|---|
| `--sc-bg` | `#0B0A12` | `--sc-surface` | `#12101C` |
| `--sc-raised` | `#181526` | `--sc-border` | `#2A2640` |
| `--sc-text` | `#E6E4F0` | `--sc-text-2` | `#A8A4BC` |
| `--sc-text-muted` | `#8B87A3` | `--sc-accent` | `#A78BFA` |
| `--sc-accent-solid` | `#7C3AED` | `--sc-accent-solid-hover` | `#6D28D9` |
| `--sc-link` | `#34D399` | `--sc-user-bg` | `#1A1630` |
| `--sc-user-border` | `#3B3360` | `--sc-cyan` | `#22D3EE` |
| `--sc-ok` | `#4ADE80` | `--sc-warn` | `#FBBF24` |
| `--sc-danger` | `#F87171` | `--sc-stop` | `#EF4444` |

The approved muted text has calculated contrast 5.713:1 on `--sc-bg`, 5.456:1 on `--sc-surface`, and 5.189:1 on `--sc-raised`. Emerald is limited to sources and starter-card prompt glyphs.

| Token | Value | Use |
|---|---|---|
| Platform base | `#080b14` | Page background of admin and document screens |
| Platform panel | `#0f1625` | Side panels, headers |
| Graphite surface | `#12151c` | Cards, list rows, drawers |
| AI surface base | `#0c0a17` | Chat widget background |
| Border | `border-white/[0.08]` | All dividers and card borders |
| Input fill | `bg-white/[0.04]` | Inputs, textareas, selects |
| Platform accent | `emerald-400` and `emerald-500` | Admin and document screens |
| AI accent | `violet-400` and `violet-500` | Chat widget only |
| Primary button (platform) | `bg-emerald-500 text-slate-950 hover:bg-emerald-400` | |
| Primary button (AI surface) | `bg-violet-500 text-white hover:bg-violet-400` | Check contrast is at least 4.5:1 |
| Text | `text-slate-100` primary, `text-slate-400` secondary, `text-slate-500` muted | Follow the existing app's text classes if they differ |

Other surfaces use one accent per surface; the Support console uses its emerald link token only as described above.

Ticket status chips (small, `text-xs`, `rounded-md`, border `border-white/[0.08]`, 10% tinted fill with a 300-level text colour):

| Status | Colour |
|---|---|
| `draft`, `cancelled`, `closed` | slate |
| `pending_approval` | amber |
| `approved`, `resolved` | emerald |
| `in_progress` | sky |
| `rejected` | red |

Never rely on colour alone. Every chip carries its text label.

## 3. Typography, icons, shape, motion

- Font: Inter. Body `text-sm`, meta `text-xs`, section titles `text-base font-semibold`, screen titles `text-lg font-semibold`. Weights 400, 500, 600 only. Numerals in lists and counters use `tabular-nums`.
- Icons: the app's existing outline SVG icon set, one stroke width everywhere. No emoji, no filled icons, no icon fonts.
- Shape: cards `rounded-xl`, controls `rounded-lg`, chips `rounded-md`. Spacing in multiples of 4. No heavy shadows, no glow, no gradient fills outside the Support launch card's existing glow and shimmer.
- Motion: `framer-motion`, 150 to 200 ms, ease-out, opacity and small translate only. Respect `prefers-reduced-motion` (no motion at all in that case).
- Empty states: an outline icon, one line of text, and one action. No illustrations, stock images or cartoon graphics.

## 4. Chat widget

**Console chrome.** The header reads `support ~ bytesbase`; chrome, labels, statuses and inputs use JetBrains Mono (Latin 400 and 500), dynamically imported once when the panel or `/support` opens. Answer and question text remain sans. Keyboard focus uses a 2 px accent outline with a 2 px offset, except the composer and inline edit textareas, whose single border changes to the accent on focus.

**Layout.** The chat has two presentations that share the same components and state.
- **Panel (default).** Open the panel with the navbar Support icon; on `/director` and `/director/team` only, use the floating fallback instead because those routes have no navbar. The entry points and panel are available only while authenticated and are hidden on `/support`. At the navbar's `lg` breakpoint and above, the panel overlays the right edge at 420 px wide and full viewport height; it does not resize the page. Below `lg`, it fills the screen with safe-area padding, traps focus and locks page scrolling until closed. The header has the title `support ~ bytesbase`, an Expand button, a close button and views: Chat, History and My tickets.
- While impersonating, the panel and expanded workspace layer start below the banner and use the remaining viewport height. The banner publishes its measured height as `--impersonation-banner-h`, updates it when resized, and removes it when inactive; Support defaults to a zero offset.
- **Workspace (expanded).** The Expand button navigates to `/support` with `state: { backgroundLocation, returnTo }` and opens the workspace as a full-screen layer over the page (`role="dialog"`, `aria-modal="true"`, fixed `inset-0`, `z-[80]`, `dvh` and safe-area insets). The page behind stays mounted, with its data, local state and scroll position: the app routes render against `backgroundLocation`. Global location effects (scroll-to-top, scroll-to-hash) use the background location, so opening or closing the layer never resets scroll or refetches. While the layer is open, focus moves into it and is trapped, and page scroll is locked and restored exactly on close. Escape, the Collapse button and browser Back all remove the layer (Collapse calls `navigate(-1)`); the panel then reappears with the same conversation open. A direct visit or reload of `/support` without a background renders the page-less workspace; Collapse there goes to `returnTo` (or `/home`) and reopens the panel. The impersonation banner and the search modal stay above the layer. Desktop layout: a conversation sidebar on the left (about 280 px, collapsible), and a centred message column (at most 720 px wide) with the composer fixed at the bottom. Mobile: the sidebar becomes a drawer opened from a "History" button in the header. The workspace uses the same violet AI surface and the same tokens. It adds no new accent, library or icon set.
- The open conversation id is kept in `sessionStorage` (the one allowed item) so Expand and Collapse keep the thread. Message text is never stored in the browser.
- The panel remains open across page navigation, closes on reload or logout, and closing it does not stop a streaming answer.

**Conversation history** (panel: a "History" view next to Chat and My tickets; workspace: the sidebar).
- Lists the user's own conversations, newest first, from `GET /v1/chat/conversations` (cursor-paginated, as approved in OQ-23; "Load more" at the end of the list). Selecting one loads it with `GET /v1/chat/conversations/{id}` and sets it as the current conversation.
- Each row shows a title and a relative time ("Today", "Yesterday", a date). The title is the first user message shortened to 60 characters, unless the API returns a title. Check the response fields against `docs/contracts.md` section 3 in P1-12; if a field is missing, raise a small contract task in the backend repo, do not invent fields.
- **New chat** (a button above the list and in the header) clears `conversation_id`, so the next message starts a new conversation.
- Each row has a delete action for that conversation only, disabled while it is streaming. Confirm with "Delete this conversation and its messages? This cannot be undone." On confirmation call `DELETE /v1/chat/conversations/{id}`; remove it from history on 204 and clear the current conversation if needed. This is a hard delete. Explicit deletion also removes linked unanswered-question rows; the 90-day conversation TTL can leave such rows behind.
- States: loading skeleton rows, empty ("No conversations yet" with the New chat action), error with Retry.

**Empty state and starter questions.** A new conversation shows a decorative, fixed-width console box typing `> support_ready` once, the heading "Ask about BytesBase", one line saying what the assistant covers, and up to four starter questions as buttons. Reduced motion shows the complete text immediately with a static caret. Selecting a question sends it as a normal message, with a fresh `Idempotency-Key`.
- Starter questions are static text in the frontend config, chosen by the user's `role` (read from the token the app already holds, never sent to the server as a parameter). They are not generated by the model.
- Every starter question must be answerable from the published documents. Keep the lists in one file, and keep a copy in `evals/` so the P1-13 evals check that each one retrieves a source and is not low confidence.
- Examples to start from (replace with questions the documents answer): student and coordinator: "How long does the registration code last?", "How do I bookmark a post?", "Who can create an event?"; admin: "What can an admin do?", "How do I see analytics?"; director: "How long does a tenant impersonation session last?".

**Answer text.** Render a safe minimal markdown subset: bold, italic using single-asterisk emphasis, line breaks, and ordered and unordered lists. Do not render HTML. No prompt change or new eval baseline is required for this decision.

**Components.** `SupportPanel`, `SupportWorkspace`, `ConversationList`, `EmptyState` (with `StarterQuestions`), `MessageList`, `UserMessage`, `AssistantMessage` (streamed), `SourcesList`, `ToolStatusLine`, `DraftTicketCard`, `SimilarTicketsList`, `Composer`, `EscalationBanner`, `ErrorBanner`, `MyTicketsView`, `TicketDetailDrawer`.

**Streaming behaviour.**
- Chat transport using axios (not EventSource, because the request is a POST, and not bare fetch). Use a dedicated axios instance for the support API with the axios fetch adapter (`adapter: 'fetch'`, `responseType: 'stream'`, axios 1.7 or later) so the response body is a ReadableStream. If the repo's axios is older, use XHR `onDownloadProgress` and parse only the newly added text. Handle abort via AbortController `signal`, retry on network drop with a visible "reconnect" action (never auto-resend), and parse the SSE events from contracts section 3, including frames split across chunks. Non-2xx responses under `responseType: 'stream'` arrive as a stream: read it to text and parse the contracts section 13 error JSON before mapping. Read Retry-After from `error.response.headers`.
- Append `token` text as it arrives. Show `tool_status` as one muted line that is replaced by the next one and removed on `done`. Mapping: `kb_search` "Searching documentation", `feature_lookup` "Checking features", `find_similar_tickets` "Checking similar tickets", `my_tickets` "Looking up your tickets", `draft_ticket` "Preparing a draft", `update_draft` "Updating the draft", `escalate` "Contacting a maintainer".
- If matching active content is restricted to a higher role, render the assistant's role-level refusal as a normal answer, not an error. The stream ends with `done` and has no `sources`; never display restricted document text, titles or IDs.
- A Stop button (a filled red square in the composer) aborts the request. The partial answer stays visible and is marked as stopped.
- The last question can be edited in its own bubble, with an outlined Cancel button and a solid Save button. Save replaces a stopped or failed turn in place; Regenerate also replaces a stopped turn. If either fails, the edited question and a retryable error stay in the conversation, not the composer. A 409 keeps the previous answer parts and displays the conflict notice and Retry inline.
- Editing a completed answer instead offers "Send as new question" and explains that the original answer stays. The API cannot replace a completed turn in server history; a "replace last turn" endpoint is future work. The composer keeps its independent draft while editing, but Send is disabled until Save or Cancel. The composer blocks input beyond the 2,000-character limit, and failures appear inside the conversation turn.
- Never auto-resend a message after a dropped stream, because a draft may already exist. Show a "Reconnect" action that reloads the conversation instead.
- Consecutive answer text parts appear in a bubble; tool status, errors, the stopped label and sources remain plain console lines outside the bubble, in original part order. While streaming with no parts, a plain "Thinking…" status and spinner appear immediately without a bubble or caret. A tool status replaces that line; when text arrives, its bubble contains the streaming caret.
- Sources appear collapsed under each answer as `▸ sources (n)`, with an expanded-state toggle and a controlled list. The open list shows numbered titles only; titles remain non-interactive.
- Running tool status uses a braille spinner and the existing status text; finished status uses a check. A streaming answer has a block caret. Errors retain their existing messages and retry actions; rate limits also show a busy notice.
- Under reduced motion the spinner is a static dot, the caret is static, and the launch-card glow and shimmer are removed.
- Enter sends, Shift+Enter inserts a newline. The composer enforces the 2,000-character limit and displays the current count.

**Message parts.** An assistant message is an ordered list of typed parts (`text`, `sources`, `tool_status`, `error` in Phase 1; `draft_ticket`, `similar_tickets` and `escalation` in later phases). A registry maps each SSE event type to one component, and adding a feature means adding one registry entry and one component. An unknown event type is ignored without error. A part is replaced in place when a later event has the same key (for example `ticket_id`). The model never produces UI. Every action button is application code that calls an API on a user click.

**Draft card** (from the `draft_ticket` event, replaced in place when a later event arrives for the same ticket).
- Shows: type chip, editable title, editable description, severity select and steps (bugs only), the routing line, similar tickets if any.
- Routing line from `routes_to`: `tenant_admin` "Your tenant admin will review this.", `director` "The platform maintainer will review this.", `auto_approved` "This will be approved automatically."
- Do not display `suggested_repo` or `related_repos` to students or coordinators (internal detail).
- Actions: Edit (inline, saves with `PATCH /v1/tickets/{id}`), Submit (primary, calls `POST /v1/tickets/{id}/submit`), Cancel (calls `DELETE /v1/tickets/{id}`, secondary).
- A muted line shows when the draft expires, from `expires_at` (for example "Saved as a draft. Expires in 3 days if not submitted."). Any edit resets it. If the draft has expired, the card shows "This draft expired. Ask me to start again." with no actions.
- After Submit the card becomes "Submitted. Waiting for approval." with a link to My tickets. A `conflict` error shows "This draft changed. Reload to see the latest." and refreshes the card.
- The model cannot press these buttons. Submit is always a user click.

**Similar tickets.** Up to three rows: title, status chip, and a "Same issue (+1)" button that calls `POST /v1/tickets/{id}/plus-one`. After it succeeds the row shows "Added".

**My tickets view.** List of own tickets with status chips and a status filter, including a Drafts filter. Each draft row shows its title and expiry, with Resume (reopens the draft card in the chat), Edit and Discard (calls `DELETE /v1/tickets/{id}`). Expired drafts appear as `cancelled`. Selecting one opens a drawer with the details. The timeline appears once the contract defines the payload (open item in the tracker). Never show GitHub URLs to students or coordinators.

**Escalation banner.** On the `escalated` event: "A maintainer has been notified." and the composer stays usable.

**Launch flag (rollout).** The widget ships dark and is opened in stages with three build-time variables (see `.env.example`):

- `VITE_SUPPORT_MODE`: `off`, `coming_soon` or `live`. Unset or any other value means `off`.
- `VITE_SUPPORT_API_URL`: the Support API base URL. There is no localhost fallback in production builds; a local `.env` supplies it for development.
- `VITE_SUPPORT_LIVE_ROLES`: comma-separated roles (trimmed, case-insensitive) that get the real chat while the mode is `coming_soon`. It is ignored when the mode is `live`.

`getSupportMode(role)` in `src/support/supportMode.js` resolves the effective mode: `off` gives `off`. `live` gives `live` only when the API URL is set, otherwise `coming_soon`. `coming_soon` gives `live` only when the role is listed and the API URL is set, otherwise `coming_soon`. The role is the REAL logged-in role: while a director impersonates a tenant, the stored `role` is the tenant's, so the director's own role is read from the impersonation backup instead.

| Effective mode | Behaviour |
| --- | --- |
| `off` | No navbar icon, no panel, no fallback button. `/support` redirects to `/home`. |
| `coming_soon` | The navbar icon (aria-label "Support, coming soon", tooltip "Support (coming soon)") carries a small "Soon" dot and opens the same panel container (420 px overlay on desktop, full screen on mobile, same focus, Escape and dialog rules) with the launch card. No Expand button, tabs or History. `/support` shows the same card with a Close action that goes to `/home`. The fallback button on `/director` and `/director/team` follows the same mode. |
| `live` | The full widget described above. |

In `off` and `coming_soon` the chat provider is inert: it reads no sessionStorage and calls no conversation list, `getConversation` or `streamChat`.

Rollout stages: (1) `off` while the code is merged and deployed; (2) `coming_soon` for everyone, optionally with `VITE_SUPPORT_LIVE_ROLES` to let a pilot role use the real chat; (3) `live` for everyone, once the API URL is set.

**Launch card.** Same Support console surface and tokens, no new library or icon set. Content: tag "Launching soon"; title "BytesBase Support is coming soon"; body "An assistant that answers your questions about BytesBase using our official documents, with sources you can check."; three cards ("Instant answers", "Built for your role", "Human help when needed", each with its one-line description); a three-step strip "Answers" (In progress), "Tickets" (Next), "Integrations" (Later) with no dates; and a "Got it" button that closes it ("Close" on `/support`). There is no "Notify me" button and no form. A soft violet glow behind the Support icon and a subtle shimmer are switched off when the user prefers reduced motion. Safe-area padding on mobile, 44 px touch targets, 4.5:1 text contrast.

**Stream comments.** The API sends `: keep-alive` comment lines while an answer is pending. The SSE parser ignores every line that starts with `:`, so they never become an event, an error or an empty token.

## 5. Admin ticket queue (admin)

- Screen in the admin area, following the existing admin navigation conventions. Table of pending tenant tickets: title, type, requester role, age, status. Row opens a detail drawer.
- The Ticket API returns `requester_id` and `requester_role` only. Resolve display names with the platform's existing user endpoints, subject to existing permissions. If that is not possible, show the role and a short id.
- Drawer shows the full description, severity, steps, and similar-ticket hints. Actions: Approve (primary), Reject (secondary, requires a reason).
- Self-approval is never offered: hide the actions on tickets the admin raised (the API refuses it anyway).
- After an action, show a toast, remove the row, and handle `conflict` by refreshing the row.

## 6. Notification bell (Phase 3, admin and director)

Bell with an unread count, a dropdown list of notifications, per-item mark as read (`POST /v1/notifications/{id}/read`). New items arrive through the existing Socket.io connection. The event name and payload are defined in P3-05 (open item in the tracker).

## 7. Knowledge management (Phase 3, director and tenant admin)

One screen area with two tabs for the director, **Documents** and **Feature specs**. Tenant admins see only Documents, limited to their own tenant, with no preview, rollback, audience editor, delete or feature specs. Emerald admin theme.

**Documents tab**
- Table: title, scope chip (Global or tenant), doc type, version, status chip, updated date. Status chips: `staged` amber, `active` emerald, `superseded` slate, `unpublished` red. While `ingest_status` is `processing` show a "Processing" chip with a progress indicator; `failed` shows a red chip with the reason and a retry action. A staged version shows "Ready to publish" only when `ingest_status` is `ready`.
- Upload: drag and drop or file picker, PDF only, size cap from configuration shown in the helper text, fields for title, document type and audience (role checkboxes, all selected by default). Validation findings appear as a list: errors (block publishing) in red, warnings ("flagged, not blocked") in amber.
- Detail drawer with version history: each version's status, uploader, dates and findings. Actions per version: Preview, Publish (ready staged versions, director for global), Unpublish, Roll back (superseded or unpublished versions, director). Every unpublish and rollback asks for a reason in a textarea and a confirmation step.
- Audience editor (director): role checkboxes with a note that narrowing takes effect immediately.
- Delete (director): a destructive confirmation that names the document, requires a reason and requires typing the document title. States clearly that this is permanent and removes all versions.
- The director sees a short note after Publish, Unpublish or Rollback: "Applied. New questions use this version now."

**Feature specs tab (director)**
- List: name, `feature_key`, repo, roles as chips, status chip, updated date.
- Form: `feature_key` (locked after the first save), name, repo (select from the configured repos), roles (checkboxes), keywords (tag input), body (textarea with a character counter against the limit). Save creates a staged version; the same publish, preview, rollback, unpublish and delete actions as documents apply.
- Import: drop one or more `.md` files, run a dry run, show a per-file result list (ok or the errors with line context), then confirm the import. Export downloads the markdown file.

**Preview panel (director)**
- Violet AI-surface styling, because it is the assistant talking. Side panel opened from a staged version: a role selector (student, coordinator, admin, director, super_director, readonly_director) and, for tenant content, a tenant selector; a message box; streamed answer with sources. Sources that came from the previewed version carry a "Staged version" chip.
- A banner states "Preview: nothing is saved and nothing is sent."

## 8. States every screen must handle

Loading (skeletons for lists, never a lone spinner), empty, error (message from the table below plus a retry), permission denied, offline, and rate limited.

| Error code | Message shown |
|---|---|
| `unauthorized` | Your session has expired. Sign in again. |
| `forbidden` | You do not have access to this. |
| `not_found` | We could not find that. |
| `validation` | Check the highlighted fields. |
| `conflict` | This was changed elsewhere. Reload to see the latest. |
| `rate_limited` | You are sending messages too quickly. Try again in a moment. |
| `internal`, `unavailable` | Something went wrong on our side. Try again, or ask for a person. |

For a chat stream or conversation-delete `conflict` caused by an active stream, show "This conversation is responding. Try again when it finishes." A concurrent send can return `409` even if another tab started the stream; other conflicts retain the general message above.

Copy is plain and short. No exclamation marks, no emoji, no humour.

## 9. Client data rules

- Auth tokens stay in `js-cookie`, as the app already does. User data uses the app's existing encoded storage helpers.
- Do not store chat messages, ticket text or draft content in localStorage or sessionStorage. The current `conversation_id` may be kept in sessionStorage.
- The client never sends `tenant_id`, `user_id` or `role` to the support endpoints. They come from the token.
- All support calls go directly to the support API base URL from the frontend's environment config (one domain, paths under `/v1/...`). Send `Authorization: Bearer <token>` taken from the existing auth cookie. Never send `tenant_id`, `user_id` or `role`.
- On `401` the widget shows "Your chat session is invalid" and does not run the platform expired-session flow, because an Agent API `401` can come from a `JWT_SECRET` mismatch or a chat-specific problem while the platform session is still valid. On `429` read `Retry-After` and show the rate-limited message with the wait time.

## 10. Accessibility and responsiveness

- Message list is `role="log"` with `aria-live="polite"`. Visible focus ring on every control (`focus-visible:ring-2` in the surface accent at reduced opacity). The navbar Support icon matches the bell's size; mobile chat-panel controls target at least 44 px. Escape closes the full-screen panel, or the desktop panel when focus is inside it. Focus returns to the trigger on close.
- Check text contrast at 4.5:1 or better on each surface.
- Verify layouts at 360 px and 1280 px widths.

## 11. Tests

Component tests for each state (loading, empty, error, permission denied, streaming, aborted, rate limited, conflict), using the repo's existing test setup. No new UI libraries without approval.

Console restyle verification: automated tests cover source disclosure, starter cards, status markup and reduced-motion CSS; the build emits the mono fonts separately. The muted-token contrast was calculated against the three console backgrounds. No browser visual, viewport, keyboard-focus appearance or live API verification was performed.

## 12. Do not

Emoji, stock or cartoon illustrations, playful fonts, gradient fills, glow, accents other than violet (except emerald for source titles and starter-card prompt glyphs), new icon sets, `dark:` variants, storing chat content in the browser, auto-resending messages, showing internal repo names to students or coordinators.