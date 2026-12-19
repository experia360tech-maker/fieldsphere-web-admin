# Backend `develop` integration contract

**Backend**: https://github.com/experia360tech-maker/unolo-backend/tree/develop

**Inspected commit**: `4e39d770bc23298d10267337e884d35855b4e763`.

**Live API root**: `https://recolor-camping-crisping.ngrok-free.dev/api/v1` (not confirmed reachable at packaging time).

## Source-of-truth priority

1. Actual Laravel `routes/api.php` / controllers on `develop`.
2. Backend `FRONTEND_API.md` for validation, pagination, role restrictions and response structures.
3. Uploaded `Unolo.postman_collection(1).json` and `Unolo-Local.postman_environment(1).json` for usage examples and response assertions.

The Postman collection has 103 request examples across 11 folders. Several of these are repeated endpoints for different users, demonstrations and the same request with a photo. The frontend catalog contains distinct supported method/path operations only; it has **no demo-seeding scripts**.

## Areas with actual backend routes

- Login, profile, logout; company read/update; employees CRUD-like list/show/create/update/import; teams list/create/update/delete.
- Attendance punch-in/out and record/photo reads, roster shifts, daily attendance reports and approval corrections.
- GPS upload, settings and interval, live/current/history views, circular geofences.
- Tasks list/detail/create/update/bulk, alerts, reports, OTP issue, completion evidence and proof downloads.
- Clients list/detail/map/activity/create/update, visit plans, visits, checkout and private photos.
- Leave requests, cancellation, balance, calendar, policies and review decisions.
- Expenses, mileage policy, review, reports and private receipt downloads.
- Dashboard, report performance, CSV/Excel export, optional scheduled daily download.
- Push device registration and removal.

## Not backed by `develop` route(s)

- Super Admin multi-tenancy provisioning, subscription/billing management, orders, sales inventory, targets, collections, invoices, messaging and external CRM integration management.
- Polygon geofencing; only circle create/list/delete is documented.
- Continuous background GPS from a closed browser/PWA.
- Public registration/trial and booking demo submission endpoints.

No fabricated records or mock fallback are enabled for those features. Adding their genuine multi-user workflows would require the corresponding backend contract to exist. Existing backend code was not changed.

## Status and test levels

- Source inspected via connected GitHub: yes.
- Endpoint static catalog and frontend syntax parsing: run `npm run audit:integration` and `npm run typecheck`.
- Actual authenticated ngrok calls: **not verified** (ngrok inaccessible to browser tool and container DNS).
- Full `npm run build`: requires dependency installation; **not executed successfully in this environment**.
- GitHub Pages deployment: **not performed**.

This file is a static, source-derived integration audit, not a claim that the external server passed all requests.
