# Orbito mobile audit

Baseline af072f2. See [routes](api-inventory.md), [parity](feature-parity.md), [visual conventions](design-system.md) and [phase status](implementation-roadmap.md).

## Runtime boundaries

Frontend/src/App.tsx routes Vite React pages through protected and admin wrappers. Preferences gates onboarding and uses TanStack Query per user. Redux Toolkit in src/store/index.ts persists auth, admin and notes through web storage. Tasks and analytics refetch. Avoid importing that store into native code. Its persistence and API interceptors assume browser storage and cookies. Reuse pure functions from pages/preferences/model.ts and DTOs after checking imports. Replace DOM editors, portals, browser timers and drag handles at the view boundary.

DESKTOP.md and Frontend/src-tauri describe a Tauri shell, Rust-managed Go sidecar, operating system credential store and loopback bootstrap. This is not inherently a shared cloud account. Separate desktop databases cannot synchronize through mobile alone. Preserve desktop behavior. Validate shared IDs and data against a common development database before claiming parity.

## Data and permissions

Backend/internal/api/server.go mounts Chi routes. The pgx pool and transactions live under internal/database. SQL migrations own users, refresh_tokens, workspaces, tasks, task_sessions, daily_analytics, daily_activities, notes, topics, subtopics, contents and app_settings. Migration 00004 stores preferences as JSONB and onboarding and day state on users. Keep ownership checks in handlers. Send minimal preference patches. Use server session timestamps and day boundaries for timers and habits. Task writes invalidate workspace and analytics caches. Reconcile on resume rather than replaying session transitions blindly.

Authentication supports bearer access and cookies. auth.go reads refresh cookies before JSON. Match src/api/session.ts by sharing one refresh operation across failures. Validate native cookie behavior, rotation, revocation and account isolation before caching private data. google.go redirects to CLIENT_URL. Never put tokens into app links. Admin privileges must remain server-enforced.

## Deployment constraints

Web resolves VITE_API_URL and desktop uses same-origin requests. Mobile needs the existing hosted API over HTTPS. Backend/internal/config owns DATABASE_URL, Redis, JWT secrets, mail, Google credentials, callback and CORS configuration. No database hostname or Neon branch can be established from migrations. Verify a development branch with its operator before integration. No migration is needed for a new client. No model inference or agent routes were found in the registered API. Companion settings remain preferences.
