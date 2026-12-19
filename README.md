# FieldSphere — Laravel-connected frontend (no mock records)

Production-oriented responsive React + TypeScript web app using **only existing Laravel API responses**. Backend source of truth: [`experia360tech-maker/unolo-backend`, branch `develop`](https://github.com/experia360tech-maker/unolo-backend/tree/develop), inspected at commit `4e39d770bc23298d10267337e884d35855b4e763` (2026-12-16). The uploaded Unolo Postman collection provides request examples; `routes/api.php` and `FRONTEND_API.md` on `develop` control route availability and payloads.

**No Laravel setup is required to run this frontend.** The existing backend is accessed through ngrok.

## Run the frontend

```bash
npm install --include=dev
cp apps/web/.env.example apps/web/.env
npm run audit:integration
npm run typecheck
npm run build
npm run dev
```

Open `http://localhost:5173/` and visit `/#/login` to sign in with an **existing backend account**. Do not use sample credentials unless they really exist on the ngrok server. Account creation through Laravel login and provisioning is not assumed.

## What is included

- Admin/manager/employee role-adaptive workspace, validated by GET `/me`; access is ultimately enforced by Laravel.
- Dashboard from GET `/dashboard`, all supported directory, attendance, corrections, GPS, shift, geofence, task, client, client plan, visit, leave, expense, policy, report, device, and company endpoints.
- One discoverable action per distinct backend HTTP route, with actual API request fields; file uploads and private downloads use bearer-authenticated requests.
- Live GPS locations, daily route history and playback from API responses; opt-in foreground GPS upload with the backend sampling interval.
- Responsive marketing website with no fabricated KPI statistics and no fake forms for unsupported registration / billing APIs.
- No local mock database, no client-side record CRUD, no fabricated success response or silent mock fallback.

## Constraints and accuracy

- The public site requires the ngrok tunnel to remain online and permit browser CORS requests from GitHub Pages.
- This **does not add** undocumented Laravel modules. Super Admin account provisioning, subscriptions, billing, sales orders, stock, chat and external integration account management are not exposed by `develop` routes/api.php; they are deliberately **not represented as functional modules**.
- Circular geofences are supported. Polygon geofences are not a documented backend endpoint.
- Browser GPS sharing works with explicit consent while the tab is active. It is not reliable background location tracking. A true background service requires native/mobile capabilities.
- Sanctum bearer tokens are held in browser sessionStorage (survive reload, clear when the tab session ends). A server-managed HttpOnly session would require backend support. Never store production secrets in VITE_* environment variables.
- Download files through authenticated fetch, not unprotected image URLs.
- The ngrok backend was unreachable from this build environment; build/static checks are not a replacement for authenticated browser tests.

See `docs/BACKEND_INTEGRATION.md` for the full endpoint/feature matrix, expected roles and verification guidance.

## V13 validation
`npm test` checks the 86-operation catalog and all 103 sanitized Postman request examples (method/path and query names, excluding standard page parameter). `npm run test:live` runs read-only smoke checks with ADMIN_EMAIL/ADMIN_PASSWORD, MANAGER_EMAIL/MANAGER_PASSWORD and EMPLOYEE_EMAIL/EMPLOYEE_PASSWORD supplied as environment variables. It creates and revokes login sessions but does not modify business records. Do not run the full Postman demo against production. No credentials are bundled. Backend dropdown suggestions load actual paginated records; manual entry remains possible where directory access is denied. Full role-specific write workflows and browser tests remain unverified. Dependency installation was blocked by missing cached packages and the ngrok hostname did not resolve in the packaging environment.
