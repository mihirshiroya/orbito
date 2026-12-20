# Mobile verification

Use Node 24 and the Go version in Backend/go.mod. In apps/mobile run npm ci, npm run check, npm test and npm run bundle. These check token drift, strict types, unit contracts and native JavaScript packaging. They cannot establish native device compatibility.

Set TEST_DATABASE_URL exclusively to a disposable local PostgreSQL URL. Leave TEST_REDIS_URL unset or point it to an isolated test instance. Run npm run test:integration. The Go test harness migrates the disposable database, starts an isolated HTTP server per suite with the test mailer, and invokes Node against the actual Go routes. Test rows remain in that database. The ordinary Go test target does not require Node.

## Automated baseline

- 17 mobile unit tests cover calendar dates, reminder intervals, server event chunks, read deduplication, cache isolation, route files, credential boundaries, skills, build configuration and color contrast.
- 22 React Native tests cover email login, all six onboarding sections, tour dismissal and skipping, canceling preference edits, restoring a session, transient and rejected refreshes, priority and workspace edits, delete confirmation and concurrent session refresh. Run npm run test:ui. The test doubles replace secure storage, network transport and icons. Device integration still needs separate checks.
- Five local client integration suites cover access denial and isolation, registration and returning sessions, task scheduling and timer events, daily habit review, Markdown edits and stale preference conflicts.
- 107 web tests passed. The desktop Vite build succeeded with a large-chunk warning. This did not package or launch Tauri.

The local API tests also cover conflict rejection for task edits, column ordering and Markdown, note hierarchy updates and deletion, a leap-year monthly report, session revocation, password rotation and global sign-out. React Native tests exercise drag termination and release, reports, password confirmation and note drafts during search. Run the web suite with npx vitest run from Frontend. Its separate TypeScript build still reports 44 errors in files outside these changes.

## Android and iOS checks still required

1. Install a development build. Check branding and text sizes on small and wide screens with both themes, large text and reduced motion. Test the keyboard, sheet dismissal, screen reader labels and Android back.
2. Register a new account. Complete six onboarding sections, add a dated goal and change a skill stage. Reopen on web and check progress and resources. Sign in again and confirm setup stays dismissed.
3. Change one preference from web while editing the same field on mobile. Confirm the stale save fails without discarding the draft. Repeat with unrelated fields and confirm both changes persist.
4. Start a workday, create a workspace, schedule a task and run a session. Confirm the calendar day and local time. Pause on another client, resume, check the configured reminder and end the day. Review streak counts before the summary.
5. Open a folder and edit Markdown. Switch airplane mode on. Revisit previously opened screens and check last-sync times. Reconnect, confirm current server values and check there are no duplicate writes.
6. Sign out. Confirm a second account cannot see any previous account details through navigation, cached content or deep links. Test secure session restoration and server revocation after restart.
7. Test browser recovery links and staging server TLS before release. Validate physical-device performance, closed-app notifications when supported, and signed builds separately.

## Installed build acceptance checks

Run on both an Android phone and an iPhone with the OAuth settings in apps/mobile/README.md. Record device, OS version, build ID and result for each case. The cloud setup has no attached phone. The native project generation check used test client IDs and did not sign or install a build.

- Cancel Google sign-in, sign in with a staging account, restart and verify the same account returns. Connect and disconnect Google on a password account. Check that a Google-only account cannot remove its only login method.
- Open a Markdown draft and cancel the file picker. Import a UTF-8 file and reject replacement first. Confirm the old draft remains. Accept replacement, save and compare the source on web. Check the 1 MB limit.
- Confirm no media loads before a tap. Check images, a direct video, YouTube and Vimeo with permitted media. Verify playback stops when closed. Check failure behavior offline and on provider restrictions.
- Compare one completed task and focus session on both platforms. Inspect the correct local date and hour, scroll across month boundaries, and test VoiceOver and TalkBack selection. Repeat with a simultaneous edit from web.
