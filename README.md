# FieldSphere

FieldSphere is a React and TypeScript frontend for a Laravel API. The workspace supports attendance, GPS tracking, customer visits, tasks, employee management, reporting and support. Laravel enforces access for each company and role.

See the [employee and support guide](docs/EMPLOYEES-AND-SUPPORT.md) for the import template, API requirements, unread indicators and deployment checks.

## Run locally

Use Node.js 22 and npm. From the repository root, run the following commands.

```sh
npm ci --include=dev
npm run dev
```

Open [Sign in](http://localhost:5173/#/login) with an existing backend account. To select a backend, set `VITE_API_BASE_URL` in `apps/web/.env` or the root `.env` before starting Vite. The app-level file takes precedence over the root file. The API client appends `/api/v1` when needed. Use a test server for account creation and imports. Keep secrets out of Vite variables.

## Workspace

- The frontend restores sessions through `GET /me` and loads permissions through `GET /me/permissions`. Bearer tokens are stored in session storage.
- Employees supports directory search, profiles, automatic employee codes and admin-only spreadsheet imports.
- Internal Helpdesk handles company tickets. Platform Support connects company admins with the Super Admin.
- Product Categories, Products, Orders & Payments, Inventory and Sales Reports are hidden from the sidebar and public feature promotions. Their workspace routes still use existing permissions. Targets and general Reports remain visible to eligible users.
- GPS sharing requires browser permission and runs while the tab is active. Geofences are circular.

## Profile and sign-out

Company admins, managers and employees can select their avatar in the workspace header and open **Profile & Settings → Change password**. Enter the current password and confirm a different new password of at least eight characters. The backend accepts up to 72 bytes.

The authenticated `PATCH /api/v1/change-password` request sends `current_password`, `password` and `password_confirmation`. On success, Laravel revokes all API sessions. The app clears its token and displays a confirmation on the sign-in screen.

**Sign out** in the sidebar and avatar menu opens the same confirmation dialog. Cancel or press Escape to stay signed in.

## Verification and deployment

```sh
npm test
npm run build
```

The tests check the API catalog, access rules, push integration and location lookups. The production build runs TypeScript and Vite. The catalog covers generic operations. Dedicated workflows also call endpoints listed in the [guide](docs/EMPLOYEES-AND-SUPPORT.md).

Pushing to `main` triggers the [GitHub Pages workflow](.github/workflows/ci.yml). It builds with the configured shared API URL. Deploy the matching Laravel routes and database migrations before testing account creation or ticket updates on the shared environment.
