# FieldSphere integration audit — 2026-12-17

## Verification categories

- **Implemented in request client**: endpoint method and path exist in the source.
- **Wired in live UI**: the employee live workspace invokes the RTK Query client.
- **Verified against backend**: requires reachable ngrok origin, valid employee credentials, proper CORS and a live request test. **Not verified.**

## Source inspection

All documented endpoint families exist in the RTK Query client and live UI (login, `/me`, logout, attendance, locations, tasks, clients, visits, expenses, leaves). The generic `read`/`write` endpoints are dynamically parameterized.

**Important blockers:**

1. The default `/workspace` dashboard and CRUD tables still read from Redux/local mock data; they do not call the Laravel API. A separate `/live` workspace uses the Laravel API.
2. Auth token currently lives only in JavaScript memory; a reload signs out. A failed logout response does not clear the token.
3. Actual API response shapes, validation error mapping, CORS, and authenticated calls are unverified.
4. Admin employee management, task assignment, approvals, geofence management, sales/orders and other modules lack documented backend endpoints.
5. Server pagination is not yet implemented; receipt upload contract is unspecified.
6. GPS is foreground-only and browser permission based. PWA and native background GPS are separate concerns.
7. Demo RBAC is client-side only, not a security mechanism; backend must enforce permissions.

## Backend source availability

This GitHub repository contains the Vite frontend only. The remote ngrok API exposes HTTP routes, not Laravel source. This migration does not invent a backend application.

## Acceptance criteria for full integration

- Login, `/me`, logout tested with authorized test credentials.
- Attendance check-in/out and history tested against a sandbox account.
- Tasks detail/status, clients CRUD, visits, expenses and leaves tested against real responses.
- Live employee location displayed in geographic UI.
- Main dashboard and management modules use backend data where APIs exist, and show explicit DEMO labels where APIs do not.
- No `node_modules`, private `.env`, or tokens in tracked files.
