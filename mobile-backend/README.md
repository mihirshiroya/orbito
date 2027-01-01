# Orbito mobile API on Cloudflare Workers

The Worker runs TypeScript, Hono and the Neon serverless PostgreSQL driver.
It uses the existing Orbito schema. Only the Expo app needs a new API origin.
For a shared web and mobile database, follow the [Neon cutover guide](../docs/neon-cutover.md).

## Deploy

1. Use Node 24. Run these commands from the repository root.

   ```sh
   cd mobile-backend
   npm ci
   npm run typecheck
   npm run dry-run
   npx wrangler login
   ```

2. Create or select a Neon database. To share existing accounts, tasks and notes,
   use the same database as the Go backend or migrate the existing data first.
   Use a backup or a Neon branch before upgrading an existing database.
   The Worker expects all five migrations in `Backend/internal/database/migrations`.
   Run the [Goose CLI](https://github.com/pressly/goose) once from this folder
   using a direct PostgreSQL connection with TLS. These commands read the
   connection string from the environment.

   ```sh
   export GOOSE_DRIVER=postgres
   export GOOSE_DBSTRING="$DIRECT_DATABASE_URL"
   goose -dir ../Backend/internal/database/migrations status
   goose -dir ../Backend/internal/database/migrations up
   unset GOOSE_DBSTRING
   ```

   Goose tracks applied migrations. The Worker does not run migrations at startup.

3. Point the deployed `HYPERDRIVE` binding at the same Neon database as web.
   Disable query caching on that binding. Set the Worker secrets at the prompts.
   Use the Go server's signing secrets to keep existing sessions
   valid. For a new installation generate two separate random secrets.

   ```sh
   npx wrangler secret put JWT_SECRET
   npx wrangler secret put JWT_REFRESH_SECRET
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put CLIENT_URL
   npx wrangler secret put EMAIL_FROM
   npx wrangler secret put RESEND_API_KEY
   ```

   The mobile Google ID token audience is the Google web client ID. For the
   browser redirect flow, also set `GOOGLE_CLIENT_SECRET` and
   `GOOGLE_CALLBACK_URL` ending in `/api/auth/google/callback`.

   Verification and reset email use Resend over HTTPS. Set a verified sender,
   and set `CLIENT_URL` to the HTTPS origin serving the verification and
   password reset links, without a trailing slash. Delivery errors are logged.
   The default bcrypt cost is 12. Check CPU usage on the target Workers plan,
   especially on registration, login and password changes. The local integration
   tests use cost 4 for speed.

4. Deploy. The Cloudflare CLI creates the Durable Object bindings for per-IP rate limits
   and per-user timer streams. Use the actual URL printed by the CLI.

   ```sh
   npm run deploy
   curl -fsS https://orbito-mobile-api.YOUR-SUBDOMAIN.workers.dev/health/ready
   ```

   Expect `database: true`. The Worker reads PostgreSQL directly, so
   `cache: false` is expected. Timer events are pushed on Worker writes and
   refreshed every 5 seconds to catch changes made through other backends.

5. Set `EXPO_PUBLIC_API_URL` in the mobile build environment to the Worker
   origin without `/api`. Set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to match
   `GOOGLE_CLIENT_ID`. Rebuild the app. Keep database, JWT, Resend and Google
   client secrets exclusively on the server.

## Local verification

Set `TEST_DATABASE_URL` to a disposable local PostgreSQL database whose name
ends in `_test`. The integration tests insert test accounts and other data.
Use Node 24 and Go 1.26 for the cross-language tests.

```sh
npm run typecheck
npm run contracts
npm test
npm run dry-run
```

- `contracts.mjs` checks the registered HTTP methods and paths against the Go
  router. With `--integration` it uses a temporary Go build overlay to route
  the existing Go tests to a loopback TypeScript server. The Go harness runs
  migrations and sets up database fixtures. Google uses a temporary signing key
  and local JWKS fixture. Outbound email is mocked.
- `npm test` checks permissions, password recovery, concurrent rotation and the
  existing mobile client suites against the migrated test database.
- `npm run dry-run` bundles the Worker without publishing it. Live OAuth,
  email delivery, Neon connectivity and production CPU usage require separate
  verification on a deployed environment.
