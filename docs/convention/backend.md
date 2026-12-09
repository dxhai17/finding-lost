# Backend Conventions (`apps/backend`)

> Node.js + Express 5 (CommonJS) + PostgreSQL on Supabase (`pg`), deployed as Vercel serverless.
> Read together with [common.md](./common.md) (API shape, error codes, naming) and `.agents/skills/backend-api-standard/SKILL.md`.

## 1. Folder Structure

```text
apps/backend/
├── api/index.js              # Vercel entry (exports app)
├── vercel.json
└── src/
    ├── server.js             # Local entry (app.listen)
    ├── app.js                # Global middleware, route mounting, 404, error handler
    ├── config/db.js          # pg Pool (max = DB_POOL_MAX, default 3)
    ├── middlewares/          # auth.middleware.js, upload.middleware.js, ...
    ├── routes/               # <module>.routes.js: paths + middleware only
    ├── controllers/          # <module>.controller.js: validation, business rules, queries, responses
    ├── services/             # External integrations / shared logic (storage, mail, OTP, ...)
    └── utils/                # (new) pure helpers: response, validation, formatting
```

Request flow: `routes` → `middlewares` (auth, role, upload) → `controller` → (`services`) → `pool`.

| Layer | Does | Does not |
|---|---|---|
| `routes` | Declare method and path, attach `verifyToken` / `optionalAuth` / `requireRole` / upload | Contain logic or DB queries |
| `controllers` | Validate input, check ownership, query, run transactions, format responses | Call the Supabase SDK or send mail directly |
| `services` | Talk to Supabase Storage, send email, create/verify OTPs, hold logic reused by several controllers | Touch `req` / `res` |
| `utils` | Pure functions with no Express or DB dependency | Have side effects |

Business rules that need no DB (input parsing, permission and state checks) live in `services/<module>.rules.js` as pure functions so they can be unit-tested; DB queries for a module live in `services/<module>.service.js`. Multi-step writes use `config/withTransaction.js`; controllers throw `HttpError` and answer with `sendCaughtError` (`utils/response.js`).

A new module (e.g. found-item confirmation) gets its own `routes/<module>.routes.js` and `controllers/<module>.controller.js`, mounted in `app.js` under `/api/v1`.

## 2. Routes

- Prefix is always `/api/v1`. Admin endpoints live under `/api/v1/admin/...`.
- Use plural, `kebab-case` nouns. State-changing actions use `POST /<resource>/:id/<action>`:
  ```js
  router.post('/claims/:id/handover', verifyToken, requireRole('ADMIN', 'MODERATOR'), claimController.completeHandover)
  ```
- Declare static routes **before** parameterised ones (`/claims/my` before `/claims/:id`).
- Each route has a one-line comment: what it does and who may call it.

## 3. Controllers

### Handler Template

```js
/**
 * POST /api/v1/items/:id/found-reports
 * A user reports that they found the item of a LOST post
 */
const createFoundReport = async (req, res) => {
  try {
    // 1. Validate params/body
    // 2. Check existence, ownership and current state
    // 3. Write to DB (use a transaction for multi-step writes)
    // 4. Write an audit log entry for important actions
    // 5. Return the camelCase-formatted result
    return res.status(201).json({ success: true, data: formatFoundReportRow(row) })
  } catch (error) {
    console.error('createFoundReport error:', error)
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Không thể gửi xác nhận tìm thấy đồ' },
    })
  }
}
```

- Export an object at the bottom of the file: `module.exports = { createFoundReport, ... }`.
- Every handler has a JSDoc block with `METHOD /path` and a short description.
- Row formatters are named `format<Entity>Row`, convert `snake_case` → `camelCase`, and cast `BIGINT` values with `Number(...)`.
- Never return `password_hash`, OTP codes, verification tokens or `claim_proofs` from public endpoints.

### Input Validation
- URL IDs: `Number(req.params.id)`, then require `Number.isInteger(id) && id > 0`; otherwise `400 VALIDATION_ERROR`.
- Strings: check `typeof === 'string'`, `.trim()`, enforce a max length.
- Enums: normalise with `.toUpperCase()` and compare against a constant declared at the top of the file:
  ```js
  const FOUND_REPORT_STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED']
  ```
- Emails: `.trim().toLowerCase()` before storing or comparing.
- Read the body defensively: `const { a, b } = req.body || {}`.

### Errors
- Use the codes from the table in [common.md](./common.md#standard-error-codes).
- **New** code uses a helper in `src/utils/response.js` (to be added) to reduce repetition:
  ```js
  const sendError = (res, status, code, message) =>
    res.status(status).json({ success: false, error: { code, message } })
  const sendSuccess = (res, data, status = 200) => res.status(status).json({ success: true, data })
  ```
  Existing code does not have to be rewritten; refactor only when you are already changing that file.

## 4. Authentication and Authorization

- Middleware in `auth.middleware.js`:
  - `verifyToken`: login required; sets `req.user = { id, email, role, fullName }`.
  - `optionalAuth`: public endpoint that still wants to know who is calling.
  - `requireRole('ADMIN', 'MODERATOR')`: always placed **after** `verifyToken`.
- Roles: `USER`, `MODERATOR`, `ADMIN`. User status: `ACTIVE`, `SUSPENDED`.
- Check **ownership** in the controller (e.g. `claim.claimant_id === req.user.id`); never rely on the frontend hiding a button.
- Passwords: `bcryptjs` with 10 salt rounds. JWT: `jsonwebtoken` signed with `process.env.JWT_SECRET`.
- Known limitation: the logout blacklist (`revokedTokens`) is an in-memory `Set`, which **does not survive on Vercel serverless** (each instance has its own memory, wiped on cold start). For the auth upgrade, any state that must persist (revoked tokens, OTPs, refresh tokens, failed-attempt counters) must be stored in the database.
- OTPs / verification tokens: store a **hash** (bcrypt or SHA-256), with `expires_at`, a max-attempts limit, and `used_at` set once consumed.

## 5. Database

### Queries
- Always use placeholders `$1, $2, ...`. Never concatenate input into SQL.
- PostgreSQL syntax only (`ILIKE`, `INTERVAL`, `ON CONFLICT`, `RETURNING *`, `= ANY($1::bigint[])`).
- Tables with `deleted_at` (e.g. `items`) are always filtered with `deleted_at IS NULL`. Deletion is a soft delete.
- Avoid N+1 queries: load children with one `WHERE parent_id = ANY($1)` query and group them with a `Map` (see `attachProofsToClaims`).

### Transactions
Use one whenever there are several writes or a state change that can race:

```js
let client
try {
  client = await pool.connect()
  await client.query('BEGIN')
  const { rows } = await client.query('SELECT * FROM items WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [itemId])
  // ... check state, write data, write audit log
  await client.query('COMMIT')
} catch (error) {
  if (client) await client.query('ROLLBACK').catch(() => {})
  throw error // or return a 500 response
} finally {
  if (client) client.release()
}
```

- Lock the row with `SELECT ... FOR UPDATE` before checking and changing its state.
- Check state **inside** the transaction; on a bad state, `ROLLBACK` and return `409 STATE_CONFLICT`.
- Always `release()` in `finally`. The pool has only 3 connections; a leaked client stalls the whole API.

### Status Values (State Machines)
Statuses are stored as `VARCHAR` with a comment listing the allowed values. Current values:

| Table.column | Values |
|---|---|
| `items.publication_status` | `PENDING_REVIEW`, `APPROVED`, `HIDDEN`, `REJECTED` |
| `items.business_status` | `OPEN`, `RESERVED`, `CLOSED`, `RESOLVED` |
| `claims.status` | `PENDING`, `ACCEPTED`, `REJECTED`, `WITHDRAWN` |
| `users.status` | `ACTIVE`, `SUSPENDED` |
| `found_reports.status` | `PENDING`, `CONFIRMED`, `REJECTED` |
| `notifications.type` | `FOUND_REPORT_SUBMITTED`, `FOUND_REPORT_CONFIRMED`, `FOUND_REPORT_REJECTED`, `LOST_ITEM_RESOLVED` |

When adding a status, update the comment in `schema.sql`, this table, and the constant in the controller. Every transition must check that the source state is valid.

### Schema Changes (Migrations)
- Never change the production DB by hand without a file.
- Each change gets a file `database/migrations/NNN_<description>.sql` (e.g. `001_add_found_reports.sql`) that is safe to run more than once (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`).
- Also update `database/schema.sql` so it always reflects the latest schema, and `seed.sql` if sample data is needed.
- New tables have: `id BIGSERIAL PRIMARY KEY`, foreign keys with explicit `ON DELETE`, `created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP`, `updated_at` when rows are edited, and indexes on frequently filtered columns.

## 6. Audit Log

Write to `audit_logs` for every staff/admin data change and for key business steps (handover, found-item confirmation, account suspension, verification):

```js
await client.query(
  `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details, ip_address)
   VALUES ($1, $2, $3, $4, $5, $6)`,
  [req.user.id, 'CONFIRM_FOUND_REPORT', 'ITEM', itemId, 'Short Vietnamese description', req.ip || null]
)
```

- `action`: `UPPER_SNAKE_CASE`, `VERB_OBJECT` (`COMPLETE_HANDOVER`, `UPDATE_USER_ROLE`).
- `target_type`: `ITEM`, `CLAIM`, `USER`, `CATEGORY`, ...
- Written inside the same transaction as the main action.

## 7. Uploads and Storage

- Images go through `upload.middleware.js` (multer memoryStorage, max 1MB per image, 5 images) to Supabase Storage bucket `uploads` (folders `items/`, `proofs/`).
- Controllers use `file.storageUrl`. If the request fails after upload, call `removeUploadedFiles(req.uploadedFiles)` to clean up.
- Never write files to disk (`apps/backend/uploads/` is legacy data; Vercel cannot write to disk).
- Vercel limits request bodies to about 4.5MB, so the frontend must compress images before sending.

## 8. Serverless (Vercel)

- No in-memory state for anything that must persist (sessions, OTPs, rate limits, shared caches).
- No `setInterval`, cron jobs or background work after the response is sent.
- Calls to external services (e.g. sending email) must be awaited before responding, with a timeout.
- New environment variables go into `.env.example` **and** the Vercel backend project.

## 9. Comments and Logging

- Comments explain **why** (business rules, constraints), not what the code already says. Existing comments are in Vietnamese; follow the surrounding file.
- Long handlers number their steps (`// Step 1: ...`) as existing code does.
- `console.error('<functionName> error:', error)` in `catch`. Never log passwords, tokens or OTPs.

## 10. Pre-Commit Checklist

- [ ] Routes have the right `verifyToken` / `requireRole`.
- [ ] Every branch returns the `{ success, data | error }` envelope.
- [ ] Queries are parameterised; transactions `ROLLBACK` and `release()`.
- [ ] DB changes have a migration and an updated `schema.sql`.
- [ ] Important actions write an audit log entry.
- [ ] `.env.example` is updated for new variables.
- [ ] `node -c` passes on every changed file.
