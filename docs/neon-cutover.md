# Move Orbito web and mobile to one Neon database

Use the Go API for web and the Cloudflare Worker for mobile. Both must use the
same Neon project, branch, database and public schema. The Worker reads
`env.HYPERDRIVE.connectionString` in `mobile-backend/core.ts`. Check the deployed
Hyperdrive origin in Cloudflare. Setting a Worker secret alone does not change
that binding. Disable Hyperdrive query caching and exclude authenticated API
routes from edge caching so a fresh request sees the other client's commits.
An already open screen may still need to refresh.

## Prepare

1. Pause running tasks and stop writes on both clients during cutover. Back up
   local PostgreSQL and create a Neon recovery branch. Keep the original
   database read-only after cutover. Rehearse on a separate Neon branch first.
2. Verify both databases have the six Orbito Goose migrations under
   `Backend/internal/database/migrations`. Use a trusted source only. The import
   copies all users' data, including password hashes for new accounts.
3. On a machine with access to both databases and Go 1.26, inject
   `LOCAL_DATABASE_URL` (read access) and `NEON_DATABASE_URL` (direct Neon
   endpoint with SELECT, INSERT and TEMP privileges) as private environment
   variables. The command reads exported variables. Keep credentials out of
   shell history, repositories and client builds. Even a dry run transmits
   records to the selected destination inside a transaction.

## Preview and import

From the repository root run

```sh
cd Backend
go run ./cmd/import-local
```

Review the per-table counts. The default rolls back. A differing existing row
keeps its Neon values, including preferences and aggregate counters. Local-only
workspaces, tasks, closed sessions, daily records, activities, notes, topics,
subtopics and contents retain their IDs. When a daily record already exists for
the user and date, new activities attach to that record. Daily totals are not
added together. Review reports for overlapping dates. Different IDs for similar
tasks or notes remain separate. Without deletion history a missing record can
also be a prior deletion. Review new counts before committing.

Existing users keep their Neon authentication and roles. New users receive the
USER role. Reset and verification tokens, refresh tokens and installation settings
stay behind. Sign in again after switching. If an email belongs to different IDs,
verify ownership independently and repeat the command with one
`-link localUserID=neonUserID` per confirmed pair. To inspect account IDs, run
`SELECT id, email FROM public.users ORDER BY email` privately on each database.
Mismatched emails, conflicting Google identities or changed parent IDs stop the
transaction. Resolve these manually before continuing.

After reviewing the preview, repeat with the same links and the apply flag.

```sh
go run ./cmd/import-local -apply
go run ./cmd/import-local
```

Check for zero new rows on the final preview. Use the same link arguments on
both commands. Do not schedule repeated imports. A stale local copy could
reintroduce deleted records.

## Switch web

Set `ORBITO_DATABASE_MODE=neon` and the verified `NEON_DATABASE_URL` in the
Go web server environment and restart it. This mode verifies the TLS hostname,
ignores the old `DATABASE_URL`, disables automatic migrations and bypasses
Redis because Worker writes do not invalidate the Go response cache. It fails
if Neon is unavailable. The standalone desktop configuration is separate.

Before reopening writes, sign in to the same account on each client. Verify
existing records, then create a test task on web and a note on mobile and check
both after refresh. If verification fails, stop writes and investigate before
switching back. Returning to local after Neon accepts writes would lose visibility
of those new changes.

## Cross-device timer verification

Apply migrations `00005_day_version.sql` and `00006_timer_lease.sql` before deploying either API. The first preserves
the existing day status and initializes each user's version to zero. Start Day
and End Day increment that version only when the status changes. Updated clients
send the version they observed, so an old request cannot close a reopened day.
Day changes use the timer stream even when no task is running.

Deploy both APIs before updating clients. Each API takes the same PostgreSQL
transaction lock for a user before checking the observed session and writing.
An empty `expectedSessionId` means the client saw an idle timer. A conflicting
write returns HTTP 409. Refresh the board and let the user decide whether to
act again. Older clients that omit these fields lack stale-action protection.

Use the same account and database on each device, including any standalone
desktop installation. A desktop still using a local database has independent
timers. Importing data once does not connect that installation to Neon.

1. Start task A on mobile. Check that web shows its elapsed time. An open
   timer stream checks for changes through the other backend every five
   seconds. Network and background suspension can delay delivery.
2. Try to start task B on desktop. A should continue until explicitly paused
   or completed. If two starts race, only one should succeed.
3. Confirm a check-in on one device. The other should clear its prompt.
   An expired prompt uses the observed checkpoint, so it cannot pause a
   session already confirmed elsewhere.
4. Pause and restart A. Replay an action from its previous session and verify
   the new timer continues. End the day from a current board and verify the
   active session closes on both devices.

## Offline timers

Deploy the APIs and updated clients together. New sessions expire after 20
minutes unless a connected client renews them. Older clients cannot renew.
Sessions already open during migration acquire a deadline on the first
heartbeat from an updated client.

- A connected client sends a session-specific heartbeat at first observation
  and every 15 minutes while running. This leaves five minutes for retries.
  It never answers a focus check-in. The 30-second check-in window still
  applies while a client is connected.
- A stream failure or 20 seconds without frames pauses interactions. Recovery
  fetches the board before renewing the current session and releasing writes.
  User actions are never queued for replay. Check the refreshed board if a
  request was in flight when the connection dropped.
- Any connected device on the same account can keep the session running.
  If every client disconnects, the last server deadline caps recorded time.
  The Go server checks due sessions every minute. With only the Worker
  running, expiry is applied on the next timer, board or analytics request
  or active timer stream refresh. The database closes at the original cutoff
  even if that request arrives later. Reconnection never restarts a held task.
