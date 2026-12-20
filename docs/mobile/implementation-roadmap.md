# Orbito mobile implementation

Scope follows the supplied plan below. Only existing Orbito features are in scope. Proposed features with no current implementation are excluded. Check a phase only after its checks pass.

- [x] Phase 1 — Existing codebase analysis
- [x] Phase 2 — Mobile technology stack
- [x] Phase 3 — Repository architecture
- [x] Phase 4 — Local PostgreSQL integration (Neon deferred by owner)
- [x] Phase 5 — Existing UI design system migration
- [x] Phase 6 — Mobile navigation and layout
- [x] Phase 7 — Authentication and onboarding
- [ ] Phase 8 — Feature migration
- [ ] Phase 9 — Cross-platform synchronization
- [ ] Phase 10 — Offline functionality
- [ ] Phase 11 — Notifications
- [ ] Phase 12 — Performance optimization
- [ ] Phase 13 — Security
- [ ] Phase 14 — Testing
- [ ] Phase 15 — Deployment

- [x] 8A — Dashboard, activity, weekly focus chart and profile editing. Verified against local PostgreSQL and both bundle targets.

- [x] 8B.1 — Workspace creation, Kanban task creation, server focus transitions, day summary and habit review. Local integration and strict type checks passed.

- [x] 8B.2 — Notes folders, topics, sections and Markdown block editing. Local round trip preserved IDs and content. Both platform exports passed.

- [x] 8B.3 — Calendar scheduling and session history. Verified local task schedule and live session readback, strict types and date rules in two time zones.

- [x] 8B.4 — Skill transfers, gradient progress controls, multiple interests and split routine fields. Shared movement test and both exports passed.

- [x] 9.1 — Refresh account data on resume and detect stale preference changes. Concurrent sessions and existing Go preference tests passed on local PostgreSQL.

- [x] 9.2 — Foreground Kanban refresh using existing timer SSE. Verified chunk parsing and live state after a local task mutation. Native transport QA pending.

- [x] 10.1 — Session-scoped offline snapshots, stale indicators, retry and logout eviction. Cache tests and both exports passed. No persisted private content or offline writes.

- [x] 11.1 — Foreground check-ins use existing timer events and the 5, 10, 15 or 30 minute preference. Interval and event tests passed. No closed-app delivery.

- [x] 12.1 — Virtualized note folders and shared concurrent reads scoped by credential. Request-count tests and TypeScript passed.

- [x] 13.1 — Credential isolation, reset token validation, refresh rejection handling and dependency review. Three security tests passed. Dependency and device checks remain open.

- [x] 14.1 — 13 unit tests and 5 client integration suites against disposable local PostgreSQL passed. 104 web tests and the desktop web build passed. Native device checks remain.

- [x] 15.1 — EAS profiles, splash, icons and permissions. Both JS exports and Android and iOS prebuilds passed. Signing, device validation and distribution remain open.

- [x] 14.2 — Six React Native form and session tests passed including the full onboarding sequence, concurrent refresh and logout.

- [x] 8B.5 — Edit workspace details, task priority, deadlines, descriptions, planned time and workspace assignment. Verified deletion confirmation, edits and local database cleanup.

- [x] 8A.2 — One-time native product tour. Verified skip, dismissal and first-completion behavior with native component and local API tests.

- [x] 8B.6 — Reorder tasks within a workspace column using accessible buttons. Boundary tests and local PostgreSQL order readback passed.

- [x] 8B.7 — Render Markdown notes and preview unsaved drafts. Native rendering and draft preservation tests passed.

- [x] 14.3 — Verified 16 unit tests, 13 React Native tests, five mobile API suites, strict types and Android and iOS JavaScript exports. Installed-device checks remain open.

- [x] 8A.3 — Password change, session listing, revocation and global sign-out. Verified on local PostgreSQL.
- [x] 8B.8 — Monthly productivity and daily focus reports, comparisons, streaks, achievements and project totals. Verified leap-year response and month selection.
- [x] 8B.9 — Rename and delete notes and sections, edit code, search section content and invoke the native Markdown share sheet. Verified hierarchy mutations and draft preservation. Sharing still needs device QA.
- [x] 8B.10 — Drag within a board column. Tested cancellation, release and server rejection of obsolete ordering.
- [x] 9.3 — Refresh visible data, invalidate dependent mobile reads and reject stale note text, board order and task edits. Verified with local API and component tests.
- [x] 9.4 — Refresh web and desktop windows on visibility and reconnect. Ignore obsolete board and document replies. Verified web tests and desktop web bundle.
- [x] 8A.4 — Implement native Google sign-in and account connection. Tested SDK responses and Go identity verification with doubles. Generated Android and iOS projects using test client IDs.
- [x] 8B.11 — Import UTF-8 Markdown drafts and offer user-initiated HTTPS image and video loading. Tested selection, cancellation, URL handling and file cleanup.
- [x] 8B.12 — Add interactive yearly activity and weekly hourly focus grids. Checked the analytics API against local PostgreSQL and tested cell selection.
- [ ] 8 and 9 release checks — Verify physical device gestures, sharing, sign-in and simultaneous edits across installed clients. Complete OAuth configuration and remaining parity items in feature-parity.md.

## Verification log

- Phase 1 complete. Checked route inventory against Go registrations and mapped the React routes and desktop shell in the audit.
- Phase 2 complete. Expo SDK 55, strict TypeScript, dependency alignment and Android and iOS JavaScript exports passed. Device testing is pending.
- Phase 3 complete. Isolated app and native modules with a verified web brand snapshot. Type checks and both native exports passed without changing Frontend or Backend.
- Phase 4 complete. Local PostgreSQL through the existing Go API passed anonymous rejection, account isolation, repeat patch and new-session persistence tests. Neon validation deferred until a development API is supplied.
- Phase 5 complete. Shared tokens, bundled fonts and native UI primitives passed palette drift, contrast, TypeScript and both platform export checks. Device visual QA pending.
- Phase 6 complete. Phone tabs, tablet rail, stack and preferences sheet passed route inventory, type and bundle checks. Device navigation QA pending.
- Phase 7 complete. Email accounts, secure refresh, recovery and onboarding exported for both targets. Local account lifecycle tests passed. Google callback and device validation remain deferred.

---

# Orbito Mobile Application — Master Implementation Plan

## 1. Primary objective

Build a production-ready Android and iOS application for Orbito alongside the existing web and desktop applications.

The mobile application must not become a separate product. It must maintain the same visual identity, user accounts, functionality, business logic and centralized data.

### Non-negotiable requirements

- Use the existing Neon PostgreSQL database.
- Reuse the existing backend and API infrastructure.
- Reuse the existing authentication system.
- Follow the existing Orbito UI styles and design language.
- Maintain cross-platform data synchronization.
- Preserve existing web and desktop functionality.
- Do not create duplicate backend services unnecessarily.
- Do not introduce a generic mobile application design.
- Inspect the existing codebase before making architectural decisions.

## 2. Phase 1 — Existing codebase analysis

Before writing mobile application code, perform a comprehensive repository audit.

Inspect:

- Existing web application architecture.
- Existing desktop application architecture.
- Backend services and API endpoints.
- Neon database configuration and schemas.
- Authentication and authorization flows.
- State management architecture.
- Existing AI agents and tools.
- User onboarding and preferences.
- Existing UI components and design tokens.
- Typography, icons, spacing and animations.
- Existing application routes and features.
- Platform-specific dependencies.
- Environment variables and deployment configurations.

Create the following documentation:

- `docs/mobile/codebase-audit.md`
- `docs/mobile/feature-parity.md`
- `docs/mobile/api-inventory.md`
- `docs/mobile/design-system.md`
- `docs/mobile/implementation-roadmap.md`

Classify every existing feature as:

- Directly reusable
- Requires mobile adaptation
- Requires backend modification
- Desktop-only functionality
- Future mobile functionality

Do not proceed with major architectural changes until the audit is complete.

## 3. Phase 2 — Mobile technology stack

Preferred stack:

- React Native
- Expo
- TypeScript
- Expo Router
- NativeWind or an equivalent styling system compatible with existing design tokens
- React Native Reanimated
- React Native Gesture Handler
- React Native Skia where advanced graphics are required
- TanStack Query or existing compatible server-state management
- Existing compatible client-state management
- Expo SecureStore
- Expo SQLite for local caching where required
- Expo Notifications
- EAS Build

Validate compatibility with the existing repository before installing dependencies.

Avoid introducing libraries that duplicate existing functionality.

## 4. Phase 3 — Repository architecture

Prefer extending the existing repository rather than maintaining disconnected codebases.

Suggested architecture:

```text
orbito/
├── apps/
│   ├── web/
│   ├── desktop/
│   └── mobile/
├── packages/
│   ├── api-client/
│   ├── types/
│   ├── validation/
│   ├── business-logic/
│   ├── design-tokens/
│   ├── shared-utils/
│   └── platform-adapters/
├── backend/
└── docs/
    └── mobile/
```

Adapt this structure to the current repository.

Do not move or restructure working applications unnecessarily.

Extract reusable modules incrementally, ensuring web and desktop builds continue working after every change.

## 5. Phase 4 — Neon database integration

Use the existing Neon PostgreSQL database as the centralized source of truth.

Architecture:

```text
Orbito Web ───────┐
Orbito Desktop ───┼── Existing Backend API
Orbito Mobile ────┘           │
                              ▼
                       Neon PostgreSQL
```

Requirements:

- Reuse existing database schemas.
- Reuse existing ORM and migration infrastructure.
- Maintain existing user IDs and relationships.
- Reuse existing data-access services.
- Preserve existing production data.
- Implement proper user-level authorization.
- Use transactional operations where required.
- Prevent duplicate records during synchronization.
- Introduce database migrations only when necessary.

Never connect the mobile application directly to Neon using privileged database credentials.

Database connection strings and secrets must remain exclusively on the server.

Use a separate Neon development branch for development and migration testing before production deployment.

## 6. Phase 5 — Existing UI design system migration

This phase is a critical priority.

The mobile application must visually feel like Orbito, not like a generic React Native template.

Extract the existing:

- Primary and secondary colors.
- Background colors.
- Surface colors.
- Typography and font weights.
- Border radius values.
- Border styles.
- Shadows and elevation.
- Spacing system.
- Icons and illustrations.
- Buttons and inputs.
- Cards and containers.
- Loading indicators.
- Empty states.
- Error states.
- Animation timings.
- Theme configurations.
- Existing branding assets.
- Custom decorative elements.

Create a shared design-token package that can be consumed by all supported platforms.

Convert existing web-specific UI implementations into native equivalents while preserving their appearance.

For example:

| Existing web element | Mobile equivalent |
|---|---|
| CSS layout | React Native Flexbox |
| CSS variables | Shared theme tokens |
| HTML containers | View |
| HTML text | Text |
| Web buttons | Pressable |
| CSS animations | Reanimated |
| Complex SVG graphics | React Native SVG or Skia |
| Web modals | Native modal or bottom sheet |
| Desktop sidebar | Mobile navigation or drawer |
| Hover interactions | Press and gesture interactions |

Do not directly copy browser-dependent components into React Native.

Preserve the existing Orbito personality, visual details, custom graphics and animation language.

Do not replace custom UI with default operating-system styling unless required for accessibility or functionality.

## 7. Phase 6 — Mobile navigation and layout

Analyze the existing application information architecture.

Design mobile navigation around existing features rather than inventing unrelated functionality.

Potential navigation structure:

- Home
- Goals
- Orbito AI
- Activity
- Profile

Validate these destinations against the actual existing application.

Implement:

- Bottom navigation where appropriate.
- Nested navigation.
- Modal screens.
- Bottom sheets.
- Deep linking.
- Android hardware back-button handling.
- Safe-area support.
- Keyboard-aware layouts.
- Gesture-based interactions.
- Responsive phone and tablet layouts.

Maintain a consistent navigation experience across Android and iOS.

## 8. Phase 7 — Authentication and onboarding

Integrate the existing Orbito authentication provider.

Support existing authentication methods where compatible.

Implement:

- Login
- Registration
- Session restoration
- Logout
- Token refresh
- Password recovery
- OAuth deep linking, if applicable
- Secure token storage
- Existing onboarding flow
- User preference synchronization

Existing Orbito users must be able to log in using their existing accounts and immediately access their data.

Do not force existing users to complete onboarding again unless mandatory information is missing.

## 9. Phase 8 — Feature migration

Migrate existing features incrementally.

Recommended implementation order:

### Milestone A — Core experience

- Authentication
- Onboarding
- Home dashboard
- User profile
- Settings
- Theme system

### Milestone B — Productivity functionality

Migrate existing Orbito features identified during the repository audit, potentially including:

- Goals
- Tasks
- Habits
- Planning
- Progress tracking
- Daily activity
- Analytics
- Personalized recommendations

### Milestone C — AI functionality

- Existing Orbito AI assistant
- Conversation history
- Streaming responses
- Agent execution status
- Existing AI tools
- Personalized context
- Goal-aware recommendations
- Voice input, if supported

Reuse existing AI services.

Do not create a separate mobile AI engine.

### Milestone D — Platform-specific enhancements

- Push notifications
- Haptic feedback
- Native sharing
- Biometric app lock
- Home-screen shortcuts
- Widgets, if useful
- Voice interaction, if supported

Every migrated feature must preserve the existing business rules and permissions.

## 10. Phase 9 — Cross-platform synchronization

Implement reliable synchronization between web, desktop and mobile.

Requirements:

- Changes made on one platform appear on other platforms.
- Maintain stable server-generated record IDs.
- Refresh stale data when the application resumes.
- Use existing real-time infrastructure if available.
- Implement query invalidation after mutations.
- Prevent duplicate writes.
- Handle simultaneous edits.
- Handle deleted records correctly.
- Maintain consistent user preferences.
- Synchronize AI conversation history.

Reuse existing synchronization infrastructure before introducing WebSockets or other real-time services.

The backend and Neon database remain authoritative.

## 11. Phase 10 — Offline functionality

Provide a useful mobile experience when internet connectivity is unavailable.

Implement where appropriate:

- Local data caching.
- Last synchronized timestamps.
- Offline indicators.
- Read-only access to cached content.
- Queued supported mutations.
- Automatic synchronization after reconnecting.
- Retry mechanisms.
- Conflict resolution.
- User-specific cache isolation.

Use SQLite for persistent local data only when necessary.

Do not treat the local database as a replacement for Neon.

Clearly distinguish between synchronized, pending and failed operations.

## 12. Phase 11 — Notifications

Integrate mobile notifications with existing backend events.

Potential notification categories:

- Goal reminders
- Task deadlines
- Scheduled activities
- AI-generated updates
- Progress milestones
- Existing Orbito alerts

Implement:

- Push token registration.
- Device registration.
- Notification preferences.
- Timezone-aware scheduling.
- Deep linking from notifications.
- Token refresh and cleanup.
- Duplicate notification prevention.
- Permission management.

Use server-side scheduling for reliable reminders that must work when the application is closed.

Do not depend on continuous mobile background execution.

## 13. Phase 12 — Performance optimization

Optimize the application for real mobile devices.

Implement:

- Virtualized lists.
- Lazy screen loading.
- Efficient image caching.
- Optimized animations.
- Request deduplication.
- Pagination.
- Efficient state subscriptions.
- Memory management.
- Reduced-motion accessibility.
- Network request cancellation.
- Application startup optimization.

Test on lower-end Android devices as well as modern flagship devices.

Preserve visual quality without sacrificing usability.

## 14. Phase 13 — Security

Implement production-grade security.

Requirements:

- No Neon credentials in the mobile bundle.
- No private API keys in client-side environment variables.
- Secure authentication token storage.
- HTTPS communication.
- Server-side authorization.
- Input validation.
- Rate limiting.
- Secure session expiration.
- User data isolation.
- Sensitive log redaction.
- Local cache cleanup on logout.
- Proper OAuth redirect validation.
- Dependency vulnerability checks.

Never trust client-side permission checks as the only authorization mechanism.

## 15. Phase 14 — Testing

Create automated and manual tests.

### Unit testing

- Shared utilities
- Validation schemas
- Business logic
- State management
- API clients

### Integration testing

- Authentication
- Backend communication
- Neon-backed operations
- Data synchronization
- Offline recovery
- Notification handling

### End-to-end testing

- Existing user login
- New user onboarding
- Goal creation and synchronization
- AI assistant interaction
- Profile updates
- Logout and session restoration

### Visual testing

Compare mobile screens against the existing Orbito design system.

Verify:

- Typography
- Colors
- Spacing
- Component appearance
- Animations
- Theme consistency
- Branding
- Accessibility

Run regression tests for web and desktop after modifying shared packages or backend services.

## 16. Phase 15 — Deployment

Configure separate environments:

- Development
- Preview
- Production

Use EAS Build for Android and iOS builds.

Prepare:

- Android APK for internal testing.
- Android AAB for Google Play.
- iOS build for TestFlight.
- App icons.
- Splash screens.
- App permissions.
- Privacy policy.
- Store screenshots.
- Crash reporting.
- Release documentation.

Use the existing Orbito production backend only after development and staging validation.

## 17. Agent execution rules

Follow these rules throughout implementation:

1. Inspect existing code before creating new functionality.
2. Reuse before rewriting.
3. Preserve existing UI identity.
4. Do not introduce unnecessary dependencies.
5. Do not duplicate backend functionality.
6. Do not create a separate production database.
7. Do not expose database credentials.
8. Do not remove existing functionality.
9. Do not introduce breaking API changes without approval.
10. Do not execute destructive database migrations.
11. Do not leave mock data in production features.
12. Test each milestone before proceeding.
13. Document every architectural decision.
14. Make small, meaningful Git commits.
15. Report blockers and unresolved issues instead of silently bypassing them.

## 18. Final deliverables

- Working Orbito Android application.
- Working Orbito iOS application.
- Existing Neon database integration.
- Shared authentication.
- Existing Orbito UI design system adapted to mobile.
- Cross-platform data synchronization.
- Existing AI functionality integration.
- Automated tests.
- Development and deployment documentation.
- Feature parity report.
- Security checklist.
- Android and iOS build configurations.

## 19. Definition of done

The mobile application is complete when an existing Orbito user can install the application, log in with their existing account, access their existing data, use supported Orbito functionality, interact with the existing AI system and switch between web, desktop and mobile without losing information.

The application must look, feel and behave like a native extension of Orbito.
