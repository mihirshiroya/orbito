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
