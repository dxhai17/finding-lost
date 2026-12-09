# Frontend Conventions (`apps/web`)

> React 19 + Vite + React Router + axios, deployed on Vercel (`finding-lost.vercel.app`).
> Read together with [common.md](./common.md) and `.agents/skills/frontend-api-integration/SKILL.md`.

## 1. Folder Structure

```text
apps/web/src/
├── main.jsx, App.jsx, index.css   # index.css holds shared color/font variables (:root)
├── routes/AppRoutes.jsx           # All routes
├── contexts/                      # AuthContext.jsx, useAuth.js, authContextDef.js
├── services/                      # apiClient.js + <module>Service.js
├── components/                    # Shared components: PublicHeader, PortalShell, ActionDialogs
├── pages/
│   ├── public/                    # Guest and USER pages
│   ├── staff/                     # MODERATOR (and ADMIN) pages
│   └── admin/                     # ADMIN pages
├── utils/                         # Pure helpers: imageCompress, itemImageHelper, userAvatar, ...
├── assets/                        # mascot/, svg/icons/, users/
└── data/mock/                     # Legacy mock data, NOT used by API-connected features
```

## 2. File Naming

| Kind | Rule | Example |
|---|---|---|
| Page | `<Name>Page.jsx` | `ItemDetailPage.jsx` |
| Page stylesheet | `<Name>.css` in the same folder, without `Page` | `ItemDetail.css` |
| Shared component | `PascalCase.jsx` in `components/` | `ActionDialogs.jsx` |
| Service | `<module>Service.js`, exporting an object `<module>Service` | `claimService.js` |
| Hook | `use<Name>.js` | `useAuth.js` |
| Helper | `camelCase.js` in `utils/` | `imageCompress.js` |

## 3. Calling the API

- Every request goes through `services/apiClient.js` (adds `Authorization: Bearer`, uses `VITE_API_URL` or `/api/v1`).
- Components and pages **never** import axios, call `fetch`, or hardcode `http://localhost:5000` or the backend domain.
- Each backend module has a matching service. A new module (e.g. found-item confirmation) gets a new service or new functions in the closest existing one.

Service function template:

```js
import apiClient, { getApiErrorMessage } from './apiClient'

export const foundReportService = {
  async createFoundReport(itemId, payload) {
    try {
      const res = await apiClient.post(`/items/${itemId}/found-reports`, payload)
      return res.data.data
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Không thể gửi xác nhận tìm thấy đồ'), { cause: error })
    }
  },
}
```

- Always return `res.data.data` (envelope unwrapped). Pages never read `res.data.success`.
- Always `throw new Error(..., { cause: error })` (ESLint `preserve-caught-error`).
- To branch on an error code (e.g. `EMAIL_NOT_VERIFIED`), read `error.cause?.response?.data?.error?.code` in the page.
- Image uploads: compress with `compressImages` (`utils/imageCompress.js`) and send `FormData`. Never send original images.
- Display backend images through `resolveUploadUrl(url)`.

## 4. State and React

### Authentication
- Get user info from `useAuth()`: `currentUser`, `isAuthenticated`, `loadingAuth`, `login`, `logout`.
- Roles: `GUEST`, `USER`, `MODERATOR`, `ADMIN`. Wait for `loadingAuth === false` before redirecting.
- The token is stored in `localStorage` under `TOKEN_STORAGE_KEY` (`slf_access_token`). Only `AuthContext` and `apiClient` read or write that key.
- Hiding buttons by role is cosmetic. The backend enforces permissions.

### Loading Data in `useEffect`
ESLint enables `react-hooks/set-state-in-effect`, so follow the pattern used in `MyClaimsPage.jsx`:

```jsx
const [data, setData] = useState([])
const [loading, setLoading] = useState(true) // start as true; never setLoading(true) at the top of the effect

useEffect(() => {
  let cancelled = false
  someService
    .getList()
    .then((list) => { if (!cancelled) setData(list) })
    .catch((err) => { if (!cancelled) setFeedback({ type: 'error', text: err.message }) })
    .finally(() => { if (!cancelled) setLoading(false) })
  return () => { cancelled = true }
}, [deps])
```

- To reload after an action, bump a `reloadKey` state in the handler and include it in the deps, or call the service from the handler.
- Show results with a `feedback = { type: 'success' | 'error' | '', text }` state.
- Submit buttons use a `submitting` state to disable themselves and prevent double submits.

### Navigation
- Use `<Link>` / `useNavigate()` from `react-router`. Never use `<a href>` for internal routes.
- Register new pages in `routes/AppRoutes.jsx`. Staff routes exist under both `/staff/...` and `/moderator/...`.

## 5. Shared Components

Reuse these before writing new ones:

| Component | Use for |
|---|---|
| `PublicHeader` | Header of public pages |
| `PortalShell` | Staff/admin layout (sidebar + content) |
| `ConfirmDialog` | Confirming an action (confirm, delete, withdraw) |
| `ReasonDialog` | Entering a reason (reject, suspend account) |
| `ImageLightboxDialog` | Viewing an enlarged image |

Existing helpers: `userAvatar.js` (avatar by name), `itemImageHelper.js` (item image + `13_buon.svg` fallback), `dashboardHelper.js`.

Irreversible actions (found-item confirmation, handover, account suspension) always go through `ConfirmDialog`. Do not use `window.confirm` / `alert`.

## 6. CSS

- Each page has its own stylesheet, imported by the page file.
- Every class of a page starts with that **page's prefix** so pages never clash:

| Prefix | Pages |
|---|---|
| `p01-` | Home, login/register, create item |
| `p02-` | Search (`/search`), my claims |
| `p03-` | Item detail |
| `m01-` … `m04-` | Staff: dashboard, moderation, claims management, verification & handover |
| `a01-` … `a04-` | Admin: dashboard, users, categories, audit log |
| `p04-` | Report a lost item (`/lost-items/new`) |
| `p05-` | Found-item flow: choose a lost post, submit evidence (`/found-reports/new…`) |
| `p06-` | Found report detail (`/found-reports/:id`) |
| `p07-` | Notifications (`/notifications`) |
| `mf-` | Shared member form styles (`components/MemberForm.css`) |

  A new page takes the next number in its group (e.g. an email verification page is `p04-`, a new staff page is `m05-`). Add it to this table.
- Class names: `<prefix><block>-<element>`, lowercase `kebab-case` (e.g. `p02-list-card`, `p02-pagination-wrap`).
- Colors, radii and fonts come from the variables in `index.css` (`var(--color-primary)`, `var(--color-text-muted)`, ...). Do not hardcode a new color when a variable exists.
- Responsive: desktop first, with breakpoints for tablet (≤ 1024px) and phone (≤ 768px); no horizontal scroll at 375px.
- Icons: `lucide-react` or SVGs in `assets/svg/icons/`. Do not add another icon library.

## 7. Displayed Content

- UI text is Vietnamese with diacritics.
- Status codes from the API (`PENDING`, `ACCEPTED`, ...) are mapped to Vietnamese labels through a map object at the top of the file or in `utils/`; never show the raw code to users.
- Dates and times: `toLocaleString('vi-VN')`, browser timezone.
- Loading, empty and error states each have their own UI; never leave a blank page.

## 8. Environment Variables

- Only `VITE_API_URL`. Empty locally (requests go through the Vite proxy `/api` → `localhost:5000`); in production it is `https://finding-item.vercel.app/api/v1`, set on Vercel.
- `VITE_*` variables are shipped to the browser: never put secrets in the frontend.

## 9. Pre-Commit Checklist

- [ ] No hardcoded backend URL; no `data/mock` imports for API-connected features.
- [ ] API calls go through a service and show Vietnamese error messages.
- [ ] Loading, empty and error states exist.
- [ ] CSS classes use the page prefix; checked at 375px width.
- [ ] Important actions use `ConfirmDialog`.
- [ ] `npm --prefix apps/web run lint && npm --prefix apps/web run build` passes.
