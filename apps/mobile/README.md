# Orbito for Android and iOS

Work from apps/mobile with Node 24 and npm 11. Run npm ci, npm run check and npm start. Use npm run bundle to verify both native JavaScript targets without signing. A bundle is not an installable binary.

## Stack decision

Expo SDK 55 pins React Native 0.83 and React 19.2 independently of Frontend. Expo Router uses native stacks and safe areas. TypeScript strict mode covers application code. Use StyleSheet with Orbito tokens and react-native-svg for the existing brand mark. The first screen is a launch surface only.

Add libraries when their existing Orbito features migrate. Use SecureStore for rotating tokens, TanStack Query for remote state and Gesture Handler and Reanimated for gesture controls. Defer SQLite, notifications and EAS signing until their respective validations. No WebView, database drivers or server keys belong in the native client.

## Repository boundaries

Keep routes in app, native modules in src and build tools in scripts. Frontend, Frontend/src-tauri and Backend retain their existing build roots. Use the mobile lockfile in this directory. The repository root has a separate dependency graph.

Frontend owns the brand. Run npm run sync-brand after changing its CSS palette or SVG mark. Commit src/brand.json with those edits. Checking the snapshot from the full checkout catches drift while native bundling requires neither a web build nor a CSS loader. Add shared domain code only as consumers migrate.

## Local PostgreSQL validation

Run Orbito's existing Go API on port 5000 with a disposable local PostgreSQL database and test mail configuration. Run npm run test:local with Node 24. Each run creates two local accounts and uses three rate-limited auth requests. The script uses loopback only and never deletes records. Do not run it against a production-backed local proxy.

The native adapter uses access tokens and omits browser cookies. For Android emulators the host alias is 10.0.2.2. For iOS simulators use 127.0.0.1. Local HTTP is limited to development mode. Hosted integration requires an HTTPS API origin. Never put DATABASE_URL or keys in an Expo environment. Native transport and cookie behavior still need device testing.

## Navigation

Expo Router maps orbito://overview, orbito://kanban, orbito://notes and orbito://profile to the existing workspace sections. On phones use bottom tabs. At 768 logical pixels and above they move to the left. Tabs retain back history. The native stack handles Android back and iOS gestures. Preferences uses a draggable form sheet with a profile fallback for direct links. Verify rotation, keyboard resizing, sheet dismissal and Android back on devices before release. Destinations are wired before their feature data migrates.

## Accounts and onboarding

Set EXPO_PUBLIC_API_URL to the Go API origin without /api. In local development the emulator defaults described above are automatic. Release builds require an explicitly configured HTTPS origin. The same email/password endpoints serve web and native users. Access tokens remain in memory and SecureStore holds the rotating refresh token per server. Sign out removes local credentials even if server revocation cannot be reached. Login links with a reset token can use orbito://login?token=… in development. Existing reset emails continue to open the web flow. Google browser redirects currently go to CLIENT_URL, so native Google sign-in remains deferred pending an authorized native callback.

Run node --test scripts/session.test.mjs against a disposable local database to verify account lifecycle and returning-user onboarding. Start EAS builds from apps/mobile in the Git checkout. The root .easignore includes the Expo app, the shared preferences model and the notes media helper. Update that file when adding shared imports or build inputs outside app, src or assets. Routine times use 24-hour text and goal dates use YYYY-MM-DD. Test secure storage, keyboard, account recovery and platform links on devices before release.

## Workspace testing

Use TEST_API_PORT for the session and board tests when running a dedicated local Go API. Run node --test scripts/board.test.mjs with disposable test data. The server enforces day activation, completion thresholds, session exclusivity and habit streak rules. Mobile counts only uncommitted seconds since the active session started and reloads board data on app resume.

## Sync and concurrency

The mobile preference editor snapshots fields on open. A server advertising conditionalUpdates checks the original values of changed fields under the existing PostgreSQL row lock. An unrelated edit can merge. A stale edit receives HTTP 409 and preserves the local draft while the latest server data reloads. Older servers and existing clients can still use plain PATCH. Upgrade the Go API to enable this guard. No schema changes are needed. Validate with TEST_API_PORT and scripts/conflict.test.mjs against the rebuilt local server.

## Connectivity

Signed-in screens keep up to 32 recently fetched responses in session memory. A failed read shows the last refresh time and prevents resource mutations until a successful refresh. Reads retry while the screen is active. No offline restart or persisted private notes are supported. Ambiguous writes require a refresh and are never automatically replayed. A server response of 401, 403 or 404 evicts inaccessible content. Closing the app or signing out clears snapshots. Account and preference changes still require live API access.

## Optional native Google sign-in

Use a development or release build with the Google Sign-In SDK. Expo Go does not include this module. Create the OAuth clients in the same Google Cloud project.

- Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID to the web client ID accepted by the API's GOOGLE_CLIENT_ID. Keep the client secret on the server.
- Register Android package com.mihirshiroya.orbito with the SHA-1 fingerprint for each signing certificate used for testing or distribution.
- Register the same bundle identifier on iOS and set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID to its iOS client ID. Expo derives the reversed URL scheme at prebuild time. Rebuild after changing it.

Sign-in and registration use the existing register-login route. Profile → Password and sessions supports connecting and disconnecting. Deploy the matching API before enabling sign-in. POST /api/auth/google/link now requires googleToken containing a verified ID token alongside googleId and googleEmail. Older callers sending only an ID and email must upgrade. Access tokens and refresh tokens use the existing session provider.

## Mobile notes and activity

Open Add Markdown or Edit text on a Markdown block and choose Import Markdown file. UTF-8 .md, .markdown and .mdown files up to 1 MB open as drafts. Saving still requires an online connection. A confirmation protects non-empty drafts. Previews over 50,000 characters fall back to source. Tap a media button to contact its displayed host. HTTPS images, direct MP4/WebM/OGG links and approved YouTube and Vimeo video blocks use the platform's supported codecs and provider embed permissions.

Open Overview → Focus and productivity reports. Scroll horizontally and select cells for local day totals or this week's hourly focus. The yearly grid covers January 1 through today, independent of the monthly selector.
