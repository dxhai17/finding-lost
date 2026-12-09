# Common Conventions

> Applies to the whole `school-lost-found` monorepo. See [backend.md](./backend.md) and [frontend.md](./frontend.md) for area-specific rules.
> Sources: `AGENTS.md`, `CLAUDE.md`, `.agents/skills/*`. If anything here conflicts with `AGENTS.md`, `AGENTS.md` wins.

## 1. Repository Layout

```text
school-lost-found/
├── apps/web/          # Frontend: React 19 + Vite (port 5173)
├── apps/backend/      # Backend: Node.js + Express 5 (port 5000, deployed as Vercel serverless)
├── database/          # schema.sql + seed.sql (single source of truth for the DB)
│   └── migrations/    # (new) incremental DB changes for each upgrade
├── demo/              # Demo video recording pipeline
├── docs/              # Project management documents
└── meeting-notes/     # Meeting minutes (YYYY-MM-DD-topic.md)
```

- There is exactly **one** `.gitignore`, at the repository root. Never create nested `.gitignore` files, lock files or `.env` files inside `apps/*`.
- `database/schema.sql` is canonical. `docs/04-thiet-ke/sql/` is a design-document snapshot only; do not change it first.

## 2. Git

### Branches
- Never commit directly to `main`.
- The current upgrade (code and docs) is done entirely on **`feature/upgrade-version-for-system`**.
- Future branches, if any: `feature/<description>`, `fix/<description>`, `chore/<description>`, lowercase, words joined with `-`.

### Commits
Required format (checked by `.githooks/commit-msg`):

```text
[Phase] type: description (at least 10 characters)
```

| Phase | Use for |
|---|---|
| `Planning` | Plans, conventions, task assignment |
| `Requirements` | Requirement specs, use cases |
| `Design` | DB, API and UI design |
| `Execution` | Feature code, bug fixes |
| `Monitoring` | Testing, progress reports |
| `Closing` | Handover, wrap-up |

`type`: `feat | fix | docs | refactor | test | chore | wip`.

Rules:
- One commit does **one thing**. Do not mix the backend of feature A with the frontend of feature B.
- Commit order for a feature: DB migration → backend → frontend → docs.
- Write the description in English, imperative mood: `add`, `fix`, `update`, `remove`.

Examples:
```text
[Design] feat: add migration for found-item confirmations table
[Execution] feat: add found-item confirmation endpoints
[Execution] feat: add found-item confirmation UI on item detail page
[Planning] docs: add backend, frontend and common conventions
```

### Pull Requests
- PRs into `main` need at least one reviewer approval.
- Run every check in section 6 before opening a PR.

## 3. API Contract (Backend ↔ Frontend)

Every endpoint under `/api/v1` returns **one of** these two shapes:

```json
{ "success": true, "data": { } }
```
```json
{ "success": false, "error": { "code": "ERROR_CODE", "message": "User-facing message in Vietnamese" } }
```

- `code`: `UPPER_SNAKE_CASE`, English, meant for frontend logic.
- `message`: Vietnamese, ready to show to end users as-is.
- Lists currently return an array in `data`. **New** endpoints that need server-side pagination accept `?page=&limit=` and return `data: { items: [...], pagination: { page, limit, total, totalPages } }`.

### Standard Error Codes

| HTTP | code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing field, bad format, invalid enum value |
| 401 | `UNAUTHENTICATED` | Missing, invalid, expired or revoked token |
| 401 | `INVALID_CREDENTIALS` | Wrong email or password |
| 403 | `FORBIDDEN` | Missing role or not the resource owner |
| 403 | `ACCOUNT_SUSPENDED` | Account is suspended |
| 403 | `EMAIL_NOT_VERIFIED` | (new) Email not verified yet |
| 404 | `<RESOURCE>_NOT_FOUND` | `ITEM_NOT_FOUND`, `CLAIM_NOT_FOUND`, `USER_NOT_FOUND`, `FOUND_REPORT_NOT_FOUND`, `NOTIFICATION_NOT_FOUND`, `ROUTE_NOT_FOUND` |
| 409 | `STATE_CONFLICT` | Invalid state transition (e.g. confirming a closed item) |
| 409 | `EMAIL_EXISTS` | Email already registered |
| 429 | `TOO_MANY_REQUESTS` | (new) OTP resend or failed-login limit exceeded |
| 500 | `INTERNAL_ERROR` | Unexpected error |
| 503 | `DATABASE_UNAVAILABLE` | Database unreachable |

When adding a new error code, update this table in the same commit.

## 4. Naming

| Thing | Rule | Example |
|---|---|---|
| DB tables, columns | `snake_case`, plural table names | `item_images`, `claimant_id` |
| Status / enum values | `UPPER_SNAKE_CASE` | `PENDING_REVIEW`, `ACCEPTED` |
| API JSON fields | `camelCase` | `businessStatus`, `createdAt` |
| Endpoint paths | `kebab-case`, plural nouns | `/items/:id/found-reports` |
| JS variables, functions | `camelCase` | `formatClaimRow` |
| React components and their files | `PascalCase` | `ItemDetailPage.jsx` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_IMAGE_SIZE` |
| Environment variables | `UPPER_SNAKE_CASE`, frontend ones prefixed `VITE_` | `JWT_SECRET`, `VITE_API_URL` |

The backend converts `snake_case` (DB) to `camelCase` (API) in its `format...Row` functions. The frontend never reads DB column names.

## 5. Environment Variables and Secrets

- Commit only `.env.example` (empty or sample values). Never commit a real `.env`.
- When adding a variable, update the matching `.env.example` in the same commit, with a one-line comment.
- `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET` and SMTP credentials live in the backend only. The frontend has only `VITE_*` variables, and those are public.
- Production values are configured on Vercel (backend project `finding-item`, frontend project `finding-lost`).

## 6. Checks Before Committing

```bash
node -c apps/backend/src/app.js apps/backend/src/routes/*.js apps/backend/src/controllers/*.js apps/backend/src/middlewares/*.js apps/backend/src/services/*.js
npm --prefix apps/web run lint && npm --prefix apps/web run build
npm --prefix apps/backend test && npm --prefix apps/web test
```

Unit tests use the built-in `node:test` runner (no extra dependency): backend tests live in `apps/backend/tests/*.test.js`, frontend tests for pure helpers sit next to the file as `*.test.js`.

For DB changes: run the migration on a dev or local Supabase database first, then test the API.

## 7. Language

- Convention files, code identifiers, API contracts, error codes and commit messages: English.
- Text shown to users (`error.message`, UI labels): Vietnamese with diacritics.
- Project management documents in `docs/` (outside `docs/convention/`) and code comments explaining business rules: Vietnamese, following the existing style.
