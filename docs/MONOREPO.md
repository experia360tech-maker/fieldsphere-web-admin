# FieldSphere monorepo architecture

- `apps/web` is the deployable Vite React SPA (marketing, demo portals and live employee workspace).
- `packages/api-client` owns RTK Query's Sanctum bearer-token request layer.
- `packages/ui` provides reusable UI primitives shared by frontend applications.
- `docs` records backend API contracts and integration audit.
- `scripts` hosts static verification checks.

Only the React app is present. **The Laravel backend source is not in this repository** and is not fabricated here.

## Setup

```bash
npm install
cp apps/web/.env.example apps/web/.env
npm run dev
npm run typecheck
npm run build
npm run audit:integration
```

`VITE_API_BASE_URL` is a public API origin, **never put bearer tokens into Vite environment variables**. The ngrok URL is temporary.

## Deployment

Build with `npm run build`; the output lives in `apps/web/dist`. Configure GitHub Pages or hosting to publish that folder and ensure the Vite base matches the deployment URL.
