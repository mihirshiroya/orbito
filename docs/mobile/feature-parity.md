# Feature parity inventory

Classification describes migration work, not implemented screens. Source routes are in Frontend/src/App.tsx.

| Existing functionality | Classification | Native treatment |
| --- | --- | --- |
| Task, workspace, note, timer, analytics and account contracts | Directly reusable | Existing authenticated Go routes |
| Goal, skill and preference normalization | Directly reusable | Pure model functions |
| Login, registration, verification, recovery and password reset | Requires mobile adaptation | Keyboard-aware forms and verified links |
| Google sign-in, linking and unlinking | Requires mobile adaptation | Use the Google native SDK with a verified ID token |
| Onboarding, tour, profile and preferences | Requires mobile adaptation | Native steps, modal edits and focus management |
| Goals, routine, habits, check-ins, streaks, skills, resources and companion settings | Requires mobile adaptation | Retain six sections, server transitions and gesture reordering |
| Overview, activity, analytics and notifications | Requires mobile adaptation | Responsive charts and lists |
| Calendar (/Calender), Kanban, projects, tasks and workspaces | Requires mobile adaptation | Date navigation, touch boards and sheets |
| Session, focus timer, history and day summary | Requires mobile adaptation | Reconcile timer stream on resume |
| Notes, folders, editor, search and Markdown transfer | Requires mobile adaptation | Native editor and document picker |
| Account profile, security and active sessions | Requires mobile adaptation | Per-account storage and session revocation |
| Admin dashboard, user list and user details | Future mobile functionality | Keep role checks when ported |
| Public landing page | Future mobile functionality | Keep marketing on web |
| Tray, shortcuts, floating window, database setup, autostart and desktop updater | Desktop-only functionality | Leave in Tauri |
| Server delivery of existing reminders to closed apps | Requires backend modification | No push registration routes found. Defer delivery changes |

No separate AI chat, new goal dashboard or new product functionality is planned.

## Mobile scope through Phase 8

The current client supports email sessions, six onboarding sections, preferences, profile names, overview metrics, recent activity, folders and Markdown editing, workspace and task editing, first-run tour, focus transitions, daily review, scheduling and session history. It retains existing server-side permissions and streak rules. Native skill stages use touch selectors and the shared move function. The progress thumb accepts dragging and accessibility increments.

Native Google identity, Markdown import and media, weekly hourly focus and year-to-date activity grids are implemented. Live Google and device testing are outstanding. Administration is still classified as future mobile functionality. There is no new agent service or mobile-exclusive feature. Phase 8C and optional 8D additions without corresponding Orbito functionality are out of scope. Mobile notifications for existing task reminders remain tracked separately. Installed-device testing is pending.

## Mobile task ordering and notes

Move up and Move down send the ordered IDs of the selected workspace and status to the existing task reorder route. The server remains authoritative. Controls are disabled at column boundaries, during writes and while offline. The compact drag list uses the same route. Mobile submits the previous order for conflict detection.

Markdown blocks and unsaved drafts use the same native text preview. Headings, emphasis, lists, checkboxes, quotes and code use text styles. Links show their destinations. Media controls appear below the text. Loading an HTTPS image or approved video requires a tap. Direct video uses Expo Video. Only approved YouTube and Vimeo embed URLs use an isolated WebView. Imported HTML remains text. Web and native clients share the file size limit and video URL parser in packages/notes/media.ts. Unsupported syntax and notes over 50,000 characters remain readable as source. Preview never changes saved Markdown.

## Reports, account management and synchronization

Overview opens monthly reports with daily task and focus counts, 30-day comparisons, lifetime totals, streaks, project completion and achievements. Profile lists refresh sessions by issue and expiry time. The API does not identify the current device. Password changes clear all native refresh sessions and require sign-in. Access tokens can remain valid until expiry.

The same Go API serves mobile, web and desktop. Deploy the API changes before relying on conflict detection. Existing clients can omit the additional fields. Task patches compare expectedUpdatedAt in the user transaction, mobile reorder compares expectedIds with the current column, and note edits compare expectedContent in the update statement. A stale write returns HTTP 409. Folder renames, workspace edits and unversioned clients still use server write order.

Focused mobile resources refresh every 30 seconds and on resume. Visible web and desktop boards and note screens refresh every 30 seconds, on visibility changes and on reconnect. Editors defer document polling while composing. Timer events still use SSE. The server's analytics cache may delay report updates. Mobile board writes invalidate overview, report and calendar history snapshots. Note writes invalidate the folder list. No new database, sync service or schema migration is required.
