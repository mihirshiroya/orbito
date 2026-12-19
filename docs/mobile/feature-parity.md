# Feature parity inventory

Classification describes migration work, not implemented screens. Source routes are in Frontend/src/App.tsx.

| Existing functionality | Classification | Native treatment |
| --- | --- | --- |
| Task, workspace, note, timer, analytics and account contracts | Directly reusable | Existing authenticated Go routes |
| Goal, skill and preference normalization | Directly reusable | Pure model functions |
| Login, registration, verification, recovery and password reset | Requires mobile adaptation | Keyboard-aware forms and verified links |
| Google sign-in, linking and unlinking | Requires mobile adaptation | Check existing Google token flow and browser return |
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
