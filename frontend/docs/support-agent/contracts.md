# Contracts

Single source of truth shared by all phases. If a phase spec disagrees with this file, stop and ask.

## 1. Roles

`student`, `coordinator`, `admin` (tenant admin), and the platform roles `super_director`,
`director`, `readonly_director`. Director roles are distinct identities for authorization and audit.
Ticket approval and auto-approval policies for the two new roles remain undecided; no such
permissions are granted by this change.

Knowledge audience expansion is explicit: `super_director` reads `director` and
`super_director`; `director` reads `director`; `readonly_director` reads `director` and
`readonly_director`. Other roles read their exact audience value. This expansion applies to
Pinecone pre-filtering, the authoritative Mongo check, preview and feature lookup, including
feature availability. Existing `director` documents need no metadata change.

Refusal wording uses `student < coordinator < admin < {director, readonly_director} <
super_director`, not as an access hierarchy. Director roles never receive a higher-role
refusal for another director-specific audience; sibling-only matches produce the normal
no-information result without revealing the audience or document.

## 2. User token (verified directly by the support services)

The support services verify the platform's own user token. There is no separate internal token, to match how the existing Node backend and the in-post assistant already work.

- The Node backend signs the token with HS256 and `JWT_SECRET` and sets `exp`. There is no refresh token. The support services hold the same `JWT_SECRET`, read from the environment.
- The browser sends `Authorization: Bearer <token>` straight to the support services. The services verify it as in the in-post assistant: algorithm pinned to HS256, signature and `exp` checked. A missing header or token is `401`. An expired token is `401` (`unauthorized`, message "Token expired"). Any other invalid token is `401`. The error body follows section 13. The services also reject a token that has no `exp`.
- The services read the configured user ID claim (`authorId` by default), or `directorId` only when that claim is absent. If both are present and differ, the token is rejected. They read the configured `role` and `tenantId` claims and ignore `isDirector`, `permissions`, names, email and profile. Tokens and claims are never logged.
- `role` must be one of the six roles in section 1. The three director values are exact and case-sensitive; the optional `jwt_role_map` may map aliases only to non-director roles, never to a director role. An unknown role is `403`. `tenantId` must be a non-empty string for `student`, `coordinator` and `admin`; it may be null or absent for any director role. Any token with `tenantId` exactly `PLATFORM` is rejected. Other non-empty IDs are not normalized or rejected for casing or whitespace.
- `RequestContext` = `{user_id, tenant_id, role, request_id}`, built from the verified token only. Nothing in a request body, query string, tool argument or model output can change it.
- A tenantless director role's request context keeps `tenant_id = null` for retrieval and ticket behavior. The server assigns the reserved `PLATFORM` scope only to conversation, message and unanswered-question storage; ownership remains scoped to the verified user. A director role with a real tenant retains that tenant scope.
- Because every holder of `JWT_SECRET` can mint a token for any role or tenant, the secret is the same platform-wide secret, never logged, never returned, never in a config file, and loaded only from the environment or Secrets Manager. Rotating it is a platform-wide operation coordinated with the Node backend.
- Tokens are not short-lived (their lifetime is set by the Node backend), so a stolen token works until it expires. The services mitigate this by checking role and tenant only from the token, never from input, and by the per-user rate limit and draft limits. Verification happens once at the start of each request. A long stream finishes even if the token expires during it.

## 2.1 Public API edge: addressing, CORS, auth and rate limits

The browser calls the support services directly. There is no Express gateway in this path.

**Addressing.** One public domain (for example `api-support.bytesbase.me`) behind the ALB. Path rules route requests:

| Path | Service |
|---|---|
| `/v1/chat/*` | Agent API |
| `/v1/tickets*`, `/v1/admin/*`, `/v1/notifications*`, `/v1/kb/*`, `/v1/slack/*`, `/v1/webhooks/*` | Ticket API |

`/healthz` and `/readyz` are not routed publicly; the ALB health checks reach each service on its own port. Any other path returns `404` from the ALB.

**Public routes (no user token).** Only `GET /healthz`, `GET /readyz` (internal only), `POST /v1/slack/interactions` (Slack signature) and `POST /v1/webhooks/github` (HMAC). Every other route requires the user token. A test enumerates all registered routes and fails if one is neither on this list nor protected by the auth dependency.

**Middleware order (outermost first):** request id, security headers, CORS, body size limit, then per route: auth dependency (builds `RequestContext`), then the rate-limit dependency. CORS is outside the auth and rate-limit layers so that 401, 403, 429 and 500 responses still carry CORS headers and the browser can read them.

**CORS.**
- Allowed origins come from `cors_allowed_origins` (exact match, no wildcard). Local: `http://localhost:5173`. Production: `https://www.bytesbase.tech`. Staging: set when known; unset means no origin is allowed.
- Credentials are not allowed (`Authorization` header, no cookies). Methods: `GET`, `POST`, `PATCH`, `DELETE`, `OPTIONS`. Request headers: `Authorization`, `Content-Type`, `X-Request-Id`, `Idempotency-Key`. Exposed response headers: `X-Request-Id`, `Retry-After`. Preflight cache: `cors_max_age_seconds`.
- A request from an origin that is not allowed gets no CORS headers. Preflight (`OPTIONS`) needs no token and is not rate limited per user.
- Slack and GitHub webhook routes are server-to-server; CORS does not apply and no origin is added for them.

**Security headers on every response:** `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` (API responses), and a conservative `Content-Security-Policy: default-src 'none'`. Request bodies larger than `max_json_body_bytes` (JSON routes) or `upload_max_mb` (uploads) are rejected with `422` before parsing.

**Rate limits.** Per authenticated user only, keyed on the verified `authorId`, never on a body field. Sliding window in Redis, applied after auth. Unauthenticated requests are rejected by auth (401) and are not counted; the ALB (and an optional WAF in Phase 4) is the only protection against floods of bad tokens.

| Group | Routes | Starting limit per user |
|---|---|---|
| `chat` | `POST /v1/chat/stream` | 20 per minute |
| `read` | all `GET` routes | 120 per minute |
| `write` | conversation deletion and ticket and notification writes: `PATCH`, `POST` submit, cancel, plus-one, decision, resolve, promote, read | 30 per minute |
| `upload` | `POST /v1/kb/*` that carries a file | 10 per minute |
| `preview` | `POST /v1/kb/versions/{id}/preview` | 10 per minute |

Over the limit: `429` with the error body from section 13 (`rate_limited`) and a `Retry-After` header in seconds. Limits are config (`rate_limit_*_per_minute`) and tuned later (OQ-10).

**Redis outage.** Fail open with a conservative local limit: each service instance keeps an in-memory limiter at `rate_limit_local_fallback_factor` (starting 0.5) times the group limit, raises the `ratelimit_redis_down` metric and a warning log, and switches back when Redis recovers. It never blocks all traffic because Redis is down.

## 3. Agent API

| Route | Notes |
|---|---|
| `POST /v1/chat/stream` | Body `{conversation_id?: string, message: string (1 to 2000 chars)}`. Responds with Server-Sent Events. |
| `GET /v1/chat/conversations` | Own conversations only. |
| `GET /v1/chat/conversations/{id}` | Own conversation only. |
| `DELETE /v1/chat/conversations/{id}` | Hard-delete one owned conversation. |
| `GET /healthz`, `GET /readyz` | Liveness and readiness (readiness checks Mongo and Redis). |

`POST /v1/chat/stream` requires an `Idempotency-Key` header containing 1–128 characters. The key is scoped to the verified user. Repeating a completed request with the same key and body replays the saved SSE events. Reusing the key with a different body, or retrying while the original request is incomplete, returns `409 conflict`; use a new key to explicitly retry an incomplete request. Replay data expires with the message after 90 days.

Only one stream may run per conversation; a concurrent send or replay returns `409 conflict`.
Streams use an owner-scoped Mongo lease timed by MongoDB (`stream_lease_seconds`, default 45,
greater than the agent deadline), released on completion, error or disconnect; after a crash it expires.
The deadline does not forcibly stop a stream while its consumer is paused between events. If the
consumer remains paused beyond the lease, the answer can be lost: the lease fence discards a late
write. If the conversation was deleted, that write leaves no orphaned message or question row;
otherwise an incomplete user message can remain.

If active matching content exists only for a higher audience role, chat returns a normal refusal
in a `token` event followed by `done`, with no `sources` or `error` event. The refusal names only
the required role; restricted document text, titles and IDs are not returned.

`DELETE /v1/chat/conversations/{id}` returns `204` without a body on success, the same
`404 not_found` for missing and non-owned conversations, and `409 conflict` while a stream
lease is active. It uses the `write` rate limit. One Mongo transaction permanently deletes the
conversation, its messages and their idempotency/replay data, and linked `unanswered_questions`
rows. It does not delete tickets, ticket events, outbox records or audit records. A deleted key
cannot replay its old answer. The conversation TTL is 90 days after `updated_at`; TTL expiry is
asynchronous and can leave linked `unanswered_questions` rows behind. Unlike explicit deletion,
TTL expiry does not cascade. `question_redacted` applies pattern-based redaction, not guaranteed
anonymisation.

`GET /v1/chat/conversations` returns
`{"items": [{"conversation_id": string, "title": string|null, "created_at": datetime, "updated_at": datetime}], "next_cursor": string|null}`.
The title is fixed at creation from the first user message, with whitespace collapsed and trimmed,
then shortened to 60 characters. For backfill, conversations at least 90 days old, or without
exactly one owned user message matching the creation timestamp, receive a null title. This
identification assumes messages have not been independently deleted or altered. The list is
scoped to the verified user and exact tenant, ordered by `updated_at`
descending then ID descending. Its optional opaque `cursor` continues after the last returned item.
`limit` defaults to 20, is capped at `page_size_max`, and must be positive. An invalid cursor
returns `422 validation`. `next_cursor` is null on the last page. Pagination is not a snapshot:
an unread conversation updated ahead of the cursor may be missed until the first page is refreshed.

`GET /v1/chat/conversations/{id}` returns
`{"conversation_id": string, "title": string|null, "created_at": datetime, "updated_at": datetime, "messages": {"items": [{"message_id": string, "role": "user"|"assistant", "text": string, "created_at": datetime, "sources": [{title, scope, doc_id, version}]|null}], "next_cursor": string|null}}`.
For a completed assistant message, `sources` contains the items from its `sources` SSE event.
It is null when no event was emitted, for user messages, and for older messages without the field.
Existing messages are not backfilled. Ticket draft cards are deferred to Phase 2.
The detail cursor paginates messages within the requested conversation, at most `page_size_max`
per page, ordered by message ULID ascending. ULID order does not guarantee exact `created_at`
order within the same millisecond. Its `next_cursor` is the last returned message ID or null.
A missing or non-owned conversation returns the same `404 not_found`.

SSE events (`event:` name, JSON `data:`):

| Event | Data | From phase |
|---|---|---|
| `conversation` | `{conversation_id}` | 1 |
| `tool_status` | `{name, status: "started" or "finished"}` | 1 |
| `token` | `{text}` (one event per streamed text chunk) | 1 |
| `sources` | `{items: [{title, scope: "global" or "tenant", doc_id, version}]}` | 1 |
| `draft_ticket` | `{ticket_id, type, scope, title, description, severity?, steps_to_reproduce?, suggested_repo?, expires_at, similar: [{ticket_id, title, status}]}` | 2 |
| `escalated` | `{handoff_id}` | 3 |
| `done` | `{message_id, prompt_version, usage: {input_tokens, output_tokens}}` | 1 |
| `error` | `{code, message}` | 1 |

## 4. Ticket API

| Route | Who | Notes |
|---|---|---|
| `GET /v1/tickets/mine` | any role | Tickets where `requester_id` is the caller, drafts included. Filter `status` (for example `draft`). Each draft carries `expires_at`. |
| `GET /v1/tickets/{id}` | requester; approver per policy; `admin` for own tenant; `director` | |
| `GET /v1/tickets?scope=tenant` | `admin` | Own tenant only. |
| `GET /v1/tickets?scope=all` | `director` | Filters: status, type, tenant. |
| `PATCH /v1/tickets/{id}` | requester | Only while `draft`. |
| `POST /v1/tickets/{id}/submit` | requester | `draft` to `pending_approval` (or `approved` if auto-approved). |
| `DELETE /v1/tickets/{id}` | requester | Cancel while `draft` or `pending_approval`. |
| `POST /v1/tickets/{id}/plus-one` | any role | Adds caller to `followers` of a visible similar ticket. |
| `GET /v1/admin/queue` | `admin` | Own-tenant tickets with `approval_channel = in_app_queue` and status `pending_approval`. |
| `POST /v1/tickets/{id}/decision` | approver per policy | Body `{decision: "approve" or "reject", reason?, repo?}`. `reason` required for reject. |
| `POST /v1/tickets/{id}/resolve` | approver | `approved` (not on GitHub) to `resolved`, with a note. |
| `POST /v1/tickets/{id}/promote` | `director` | Phase 3: send an approved support request to GitHub, with `repo`. |
| `POST /v1/slack/interactions` | Slack | Signature verified. |
| `POST /v1/webhooks/github` | GitHub | HMAC verified. Phase 3. |
| `GET /v1/notifications`, `POST /v1/notifications/{id}/read` | any role | Own only. Phase 3. |
| `/v1/kb/...` | director; tenant `admin` for own tenant's documents | Knowledge API, see section 4.1. Phase 3. |

### 4.1 Knowledge API (phase 3)

Policy documents (PDF) and feature specs are managed here. Both are **documents with versions**: a feature spec is a `kb_documents` row with `doc_type = feature`, scope `global`, and structured fields on each version. One pipeline (stage, process, preview, publish, unpublish, roll back, delete) serves both. The repo files in `docs/feature-specs/` and `docs/seed-docs/` are bootstrap input for the CLI only. The agent never reads them at runtime. Until P3-07 adds object storage, Phase 1 records repository-relative checked-in file paths as `source_key`; the ingestion CLI reads those paths for parsing and re-embedding.

Permissions: `super_director` and `director` manage global documents and every feature spec, and can unpublish, roll back or delete any document. `readonly_director` cannot use the knowledge-management operations, including preview and listing. A tenant `admin` manages only their own tenant's documents (upload, new version, unpublish) and cannot touch feature specs or other tenants. A resource the caller may not see returns `not_found`. The routes below are planned; the Phase 1 service enforces these permissions.

| Route | Who | Body and notes |
|---|---|---|
| `POST /v1/kb/documents` | director manager (global), admin (own tenant) | Multipart: `file` (PDF), `title` (max 150), `doc_type` (`policy` or `faq`), `audience_roles[]` (default all six roles). Scope and tenant come from the token and role, never the body. Creates the document and version 1 as `staged`. Response `201`: `{document_id, version_id, version, status, ingest_status, findings: [{severity, code, message}]}` |
| `GET /v1/kb/documents` | director (all), admin (own tenant) | Cursor-paginated. Filters: `scope`, `status`, `doc_type`. Item: `{document_id, title, scope, tenant_id?, doc_type, audience_roles, active_version?, latest_version, status, updated_at}` |
| `GET /v1/kb/documents/{id}` | same | Detail plus `versions: [{version_id, version, status, ingest_status, findings, source_filename, created_by, created_at, activated_at?}]` |
| `POST /v1/kb/documents/{id}/versions` | same | Multipart `file`. New `staged` version. |
| `POST /v1/kb/documents/{id}/versions/{ver}/publish` | director (global); tenant documents publish automatically when checks pass | Allowed only when `ingest_status = ready`. Activates, supersedes the previous active version. |
| `POST /v1/kb/documents/{id}/versions/{ver}/unpublish` | director (any), admin (own tenant) | Body `{reason}` (required). Deactivates and deletes the version's vectors. Tenant admins are notified with the reason when the director does it. |
| `POST /v1/kb/documents/{id}/versions/{ver}/rollback` | director | Body `{reason}` (required). Re-activates a `superseded` or `unpublished` version. |
| `PATCH /v1/kb/documents/{id}` | director | Body `{title?, audience_roles?}`. Audience changes take effect immediately (see section 9). |
| `DELETE /v1/kb/documents/{id}` | director | Body `{reason}` (required). Permanent: removes all versions, vectors and stored files. A `kb_audit` row remains. |
| `POST /v1/kb/versions/{version_id}/preview` | director | Body `{message, as_role, as_tenant_id?}`. SSE with the same events as chat. Runs retrieval with this staged version in place of the document's active version. Persists nothing (section 4.2). |
| `POST /v1/kb/features` | director | JSON `{feature_key, name, repo, roles[], keywords[], body}`. Creates the document and version 1 as `staged`. Response as for documents, plus `feature_key`. |
| `POST /v1/kb/features/{feature_key}/versions` | director | Same JSON, `feature_key` taken from the path. New `staged` version. |
| `POST /v1/kb/features/import` | director | Multipart, one or more `.md` files in the format of section 14. Query `dry_run=true` validates only. Response `{results: [{filename, ok, feature_key?, version_id?, errors: []}]}`. Every file is reported; one bad file does not stop the others. |
| `GET /v1/kb/features`, `GET /v1/kb/features/{feature_key}`, `GET /v1/kb/features/{feature_key}/export` | director | Export returns the active (or latest) version as a section 14 markdown file. |

In the KB table, `director` means the director-management allowlist (`super_director` and `director`), never `readonly_director`. Publish, unpublish, roll back, delete and preview for a feature spec use the document and version routes above, with the `document_id` that the feature responses include.

Validation findings have `severity` of `error` (the version stays `staged` and cannot be published) or `warning` (shown to the director, not blocking, for example instruction-like text in the document). Unsupported file type, oversize file and a PDF with no extractable text are errors.

### 4.2 Preview (test before publishing)

`POST /v1/kb/versions/{version_id}/preview` lets the director ask a question against a staged version before publishing it.

- Authorization uses the token only: the caller must be `director` or `super_director`. `as_role` (and optional `as_tenant_id`) are **simulation parameters for the retrieval audience filter**, not identity. They are the one place a role value may appear in a request body, and they never change what the caller is allowed to do.
- When previewing a tenant-scoped document, `as_tenant_id` must be supplied and match that document's tenant; global-document previews may omit it. A mismatch or missing tenant for a tenant preview is a validation error.
- The agent loop runs with only `kb_search` and `feature_lookup`, intents `faq`, `feature` and `policy`. The retrieval scope is the active versions with the previewed version replacing its document's active version. The tool runner injects this scope; the model cannot set it.
- Nothing is persisted or sent: no conversation or message rows, no `unanswered_questions`, no handoff, no ticket, no notification. Token usage is recorded with `preview = true`.
- The `sources` event marks which sources came from the previewed version.
- The version must be `staged` with `ingest_status = ready`. Otherwise `conflict`.

Only the agent's `draft_ticket` tool creates tickets (as `draft`), and `update_draft` revises them while they are still drafts. There is no public create endpoint. Tool schemas and function signatures are in `docs/tools.md`.

## 5. Ticket model

A draft's `expires_at` is `updated_at` plus `draft_expiry_days`. A sweep cancels expired drafts (section 10). Expiry writes a `ticket_events` row (`draft_expired`, `actor_source` `system`), sends no notification, and frees the draft slot. An expired draft cannot be edited or submitted (`not_found` for the owner's tools, `conflict` on the API).

Types: `bug`, `feature_request`, `support_request`, `other`.
Scope: `tenant` or `platform` (`support_request` defaults to `tenant`, everything else `platform`).
Severity (bugs only): `low`, `medium`, `high`, `critical`.
Fields: `_id` (`tkt_...`), `schema_version`, `type`, `scope`, `tenant_id`, `requester_id`, `requester_role`, `title` (max 120), `description` (max 4000), `severity?`, `steps_to_reproduce?`, `status`, `approver_role`, `approval_channel`, `suggested_repo?`, `repo?`, `related_repos[]`, `github_issue_url?`, `github_issue_number?`, `followers[]`, `idempotency_key`, `version` (int, optimistic concurrency), `created_at`, `updated_at`. Unique index on (`requester_id`, `idempotency_key`).

### States and transitions

| From | To | Actor |
|---|---|---|
| `draft` | `pending_approval` | requester (submit) |
| `draft` | `approved` | system, only when the policy row has `auto_approve` |
| `draft`, `pending_approval` | `cancelled` | requester |
| `draft` | `cancelled` | system, when the draft has been idle for `draft_expiry_days` (event `draft_expired`) |
| `pending_approval` | `approved` or `rejected` | approver per policy |
| `approved` | `in_progress` | system, when the GitHub issue is created (Phase 3) |
| `approved` | `resolved` | approver, for tickets not sent to GitHub |
| `in_progress` | `resolved` | system on GitHub close (Phase 3), or `director` |
| `resolved` | `in_progress` | system on GitHub reopen |
| `resolved` | `closed` | system after `auto_close_days`, or `director` |

`rejected`, `closed` and `cancelled` are terminal. Any other transition is an error.

Approver check: when `approver_role = admin`, the actor must be an `admin` of the same `tenant_id` and must not be the requester. When `approver_role = director`, the actor must be a `director` (via Slack, the mapped identity).

`ticket_events` (append-only): `_id`, `ticket_id`, `event_type`, `actor_id`, `actor_role`, `actor_source` (`widget`, `admin_queue`, `slack`, `github`, `system`), `from_status`, `to_status`, `data`, `at`.

## 6. Approval policy table (`approval_policies`, seeded by migration)

| ticket_type | requester_role | approver_role | approval_channel | auto_approve |
|---|---|---|---|---|
| bug, feature_request, other | student, coordinator, admin | director | slack_director | false |
| support_request | student, coordinator | admin | in_app_queue | false |
| support_request | admin | director | slack_director | false |
| any | director | director | none | true |

No approval or auto-approval rule for `super_director` or `readonly_director` has been approved.
Each row also has `reminder_hours` (default `[24, 72]`) and `escalate_after_hours` (default `120`; for `in_app_queue` rows, escalates to the director in Slack). Changing routing is a data change, not a code change.

## 7. Collections (all documents carry `schema_version`)

`conversations`, `messages` (TTL 90 days), `unanswered_questions`, `kb_documents`, `kb_versions`, `kb_feature_import_receipts`, `kb_audit`, `feature_registry`, `tickets`, `ticket_events`, `approval_policies`, `outbox`, `slack_identities` (`slack_user_id`, `user_id`, `role`), `notifications`, `handoffs`, `repo_corrections`, `webhook_deliveries` (TTL).

`conversations`: `_id` (`cnv_`), `tenant_id`, `user_id`, `title` (string or null), `created_at`, `updated_at`, `active_stream?` (`lease_id`, `lease_until`), `schema_version`. New writes require a non-empty tenant ID; tenantless directors use server-assigned `PLATFORM`. Legacy null-scoped conversations are not accessible until a separately approved migration. TTL is 90 days from `updated_at`.

`messages`: `_id` (`msg_`), `conversation_id`, `tenant_id`, `user_id`, `role` (`user` or `assistant`), `text`, `created_at`, `schema_version`. New writes use the conversation's non-empty storage scope; messages expire after 90 days. Assistant messages additionally store `sources` as the SSE citation items or null; the optional additive field retains schema version 1 and is absent on older messages. User messages also store the `Idempotency-Key`, a SHA-256 request fingerprint, and the completed `response_events` array for replay. The key is unique per user.

`unanswered_questions`: new writes require a non-empty `tenant_id` matching the conversation storage scope. Legacy null-scoped rows remain unchanged.

`kb_documents`: `_id` (`doc_`), `scope`, `tenant_id?`, `doc_type`, `title`, `audience_roles[]` (the **authoritative** audience), `active_version_id?`, `latest_version`, `version_sequence?` (highest assigned version number), `created_by`, `created_at`, `updated_at`.

`kb_versions`: `_id` (`ver_`), `doc_id`, `version` (int), `status`, `ingest_status`, `source_type` (`pdf` or `markdown`), `source_key` (repository-relative checked-in path during Phase 1; object key or text in later phases), `source_hash?` (SHA-256 of a checked-in source, used to detect edits after staging), `feature_content_hash?`, `import_operation_id?` (feature import retry identity), `discard_pending` (feature discard fence), `findings[]`, `chunk_count?`, `feature?` (structured fields for feature specs: `feature_key`, `name`, `repo`, `roles[]`, `keywords[]`, `body`), `created_by`, `created_at`, `activated_at?`.

`kb_feature_import_receipts`: feature key, operation ID, normalized content hash and version ID; the feature key and operation ID are unique. Receipts survive version discard. Import skips an unchanged latest active or staged version; replaying an operation is a no-op, including after discard.

The director CLI can discard an individual never-published staged global feature version, unless it is the only remaining version or ingestion is in progress. A persisted fence blocks publication and ingestion while its vectors are removed; failures can be retried. The version row is removed, an audit row remains, and version numbers are not reused.

For checked-in policy and FAQ sources, each version uses a distinct repository-relative path. Ingestion verifies its stored hash before parsing, so modifying a staged or superseded source cannot silently change its indexed content; stage a new path for changed content.

`kb_versions.status`: `staged`, `active`, `superseded`, `unpublished`. At most one `active` version per document. `ingest_status`: `pending`, `processing`, `ready`, `failed`. A version can be published only when `status = staged` and `ingest_status = ready`, or rolled back to when it is `superseded` or `unpublished`.

`kb_audit` (append-only): `_id`, `action` (`upload`, `new_version`, `publish`, `unpublish`, `rollback`, `audience_change`, `title_change`, `delete`, `preview`), `doc_id`, `version_id?`, `actor_id`, `actor_role`, `tenant_id?`, `reason?`, `data`, `at`. It survives document deletion.

For resumable permanent deletion, the deletion audit data includes the document scope, type, tenant id, and version ids. Phase 1 never removes checked-in source files; P3-07 removes uploaded object-store files.

`feature_registry` is a **derived read model** with one row per `feature_key` that has an active version (`feature_key`, `doc_id`, `version_id`, `name`, `repo`, `roles[]`, `keywords[]`, `summary`). It is rebuilt for that feature whenever its document is activated, unpublished, rolled back or deleted. Nothing writes to it directly. `feature_lookup`, repo suggestion and role answers read it.

## 8. Outbox

`outbox` document: `_id` (`evt_...`), `event_type`, `aggregate_id`, `payload`, `status` (`pending`, `dispatched`, `failed`), `attempts`, `available_at`, `lease_until`, `created_at`, `schema_version`. Written in the same Mongo transaction as the state change. The relay claims rows with a lease, dispatches to handlers by `event_type`, retries with backoff, and moves rows to `failed` after the configured attempts. Handlers are idempotent on the event id.

Events: `ticket.submitted`, `ticket.decided`, `ticket.status_changed`, `ticket.index_requested`, `ticket.plus_one`, `notification.requested`, `handoff.requested`, `kb.version_staged`, `kb.version_published`, `kb.version_unpublished`, `kb.version_rolled_back`, `kb.document_updated` (title or audience), `kb.document_deleted`.

Local Mongo must run as a replica set (transactions require it).

## 9. Pinecone

One Pinecone document index. Its `chunk_text` string field uses integrated `llama-text-embed-v2` embeddings at 512 dimensions with the cosine metric (config: `pinecone_embedding_model`, `pinecone_embedding_dimension`, `pinecone_metric`). Documents and tickets use that same field. The app writes document records through the document API; Pinecone embeds their text on upsert and embeds query text during document search. The field is configured with `input_type=passage` for writes, `input_type=query` for searches, and `truncate=END` in both directions. Truncation at the end is accepted; ingestion must still chunk source text to the configured target before writing.

Namespaces: `global`, `tenant_<tenant_id>`, `tickets`. Document id: `<version_id>#<chunk_index>`; ticket id: `<ticket_id>`. Each document record stores its source chunk in `chunk_text`, its title in `title`, and metadata: `doc_id`, `version_id`, `scope`, `tenant_id?`, `audience_roles[]`, `doc_type` (`policy`, `feature`, `faq`), `page`, and `chunk_index`. Queries filter on `audience_roles` containing the caller's role and `version_id` in the active versions. Deleting a version removes its records by id (list by id prefix, then delete). Check Pinecone's current documentation before using delete-by-metadata-filter on serverless.

**Version lifecycle in Pinecone.** A staged version's records are written before activation and are invisible, because queries filter on the active version ids. Activation flips the active pointer in Mongo (one transaction), invalidates Redis, and only then prunes. When a version is superseded its records are kept so that a rollback is instant; only the newest `kb_keep_superseded_versions` (default 2) superseded versions per document keep records, older ones are pruned. Unpublish and delete make records immediately unreachable through active-version/document filters and request their deletion; Pinecone applies physical deletion asynchronously. A rollback first ensures the target's records exist (re-upserting from its `source_key` if they were pruned; the step is idempotent) and then activates.

**Audience is authoritative in Mongo, not in Pinecone.** `kb_documents.audience_roles` decides who may see a document. The `audience_roles` metadata on vectors is a first filter and is synchronized by `sync_audience`. Retrieval also post-filters every returned chunk against the audience map in `kb:active:*` (section 12), so narrowing an audience takes effect at once, even before vector metadata is updated. Widening takes effect when the sync finishes.

## 10. Temporal

Namespace and address from config (`temporal_namespace`, `temporal_address`); the API key from the environment (`TEMPORAL_API_KEY`). Task queues: `support-tickets`, `support-ingestion`. Workflows: `TicketLifecycleWorkflow` (id `ticket-<ticket_id>`), `DocumentIngestionWorkflow` (id `ingest-<version_id>`), `DocumentDeletionWorkflow` (id `delete-<doc_id>`), a schedule for knowledge-base review reminders, and a schedule `draft-expiry-sweep` (hourly) that runs the `expire_stale_drafts` activity. Signals on the ticket workflow: `decision`, `cancel`.

## 11. Notification matrix

| Event | Recipient | Channel |
|---|---|---|
| Ticket pending, `in_app_queue` | admins of the ticket's tenant | in-app and email |
| Ticket pending, `slack_director` | director | Slack approvals channel |
| Decision or status change on a ticket | the requester, only if `admin` or `director` | in-app and email |
| Decision or status change on a ticket | requester who is `student` or `coordinator` | none (they see status under My tickets) |
| Escalation or handoff | director | Slack escalations channel |
| Tenant document published | director | Slack (informational, with Unpublish) |
| Tenant document unpublished or deleted by the director | the tenant's admins | in-app and email, with the reason |
| Knowledge-base review due | director | Slack |

## 12. Redis keys

`rl:{group}:{user_id}:{window}` rate limits, `kb:active:{scope_or_tenant}` hash of active `version_id` to `{doc_id, title, audience_roles}` (read by retrieval for filtering and the audience post-filter), `kb:features:version` (a counter bumped on any feature activation, unpublish, rollback or delete; `FeatureRegistry` caches by it), `kb:has_tenant:{tenant_id}` boolean, `faq:{hash}` answer cache (Phase 4).

## 13. Error format

```json
{"error": {"code": "forbidden", "message": "...", "request_id": "..."}}
```

Codes: `unauthorized` (401; the message distinguishes "Token missing", "Token expired" and "Invalid token"), `forbidden` (403), `not_found` (404), `validation` (422), `conflict` (409), `rate_limited` (429, with a `Retry-After` header), `internal` (500). A ticket the caller may not see returns `not_found`.

## 14. Feature spec: fields and import file format

The director manages feature specs through the Knowledge API (form or file import). Each version holds these fields, and the same fields are the markdown import and export format:

```markdown
---
feature_key: leaderboard
name: Leaderboard
repo: bytesbase-backend
roles: [student, coordinator, admin, director, super_director, readonly_director]
keywords: [points, rank, top contributors]
---
What it does, who can use it, where to find it, known limits.
```

| Field | Rule |
|---|---|
| `feature_key` | Required, `^[a-z0-9_]+$`, at most 64 characters. Unique. Immutable once created. |
| `name` | Required, at most 120 characters. |
| `repo` | Required. Must be one of `github_repos` when that list is configured. |
| `roles` | Required, non-empty subset of the six roles. Answers "can my role use it", using the audience expansion in section 1 and not prose. |
| `keywords` | Optional, at most 20 items of at most 40 characters. |
| body | Required, at most `feature_body_max_chars`. Embedded into the `global` namespace with `doc_type = feature`. |

Import reports every error with the file name, rejects a duplicate `feature_key` within the batch, and treats an existing `feature_key` as a new version of that feature. A new version is `staged` until the director publishes it.

An optional import operation ID identifies a batch for retry. Reusing the same ID and feature key with the same fields is a no-op returning the recorded version ID; changed fields with that pair are rejected. A new operation ID or an import without an ID still skips content matching the latest active or staged version. CLI replay does not resume a failed ingestion or publish a version.

## 15. Config defaults (all overridable)

Rate limits per user per minute: chat 20, read 120, write 30, upload 10, preview 10 (section 2.1). Message max 2000 characters. Chat TTL 90 days. Dedupe similarity threshold starts at 0.80 and is tuned with evals. Retrieval starts with `retrieval_top_k_default = 5` and `retrieval_low_score = 0.35`; tune the score threshold with evals. Agent loop: max 6 steps, 30 seconds overall. Reminder hours `[24, 72]`, escalation 120 hours, auto-close 14 days. Drafts: at most 3 per conversation and 5 open per user. A draft idle for 3 days (`draft_expiry_days`, measured from `updated_at`, so any edit resets it) is cancelled by the system. Knowledge base: keep vectors of the 2 newest superseded versions per document, active-version cache safety TTL 60 seconds (invalidation on every publish, unpublish, rollback and delete is immediate; the TTL only covers a missed invalidation).