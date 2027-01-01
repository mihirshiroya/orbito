<p align="center">
  <img src="Frontend/public/orbito-icon.svg" width="72" alt="">
</p>

<h1 align="center">Orbito</h1>

<p align="center">
  Plan your day, focus on one task at a time, and see where your time went.
</p>

<p align="center">
  <a href="#your-first-focus-session">Try a workflow</a> ·
  <a href="#features">Explore features</a> ·
  <a href="#choose-a-platform">Choose a platform</a> ·
  <a href="#local-development">Run locally</a>
</p>

![Orbito mobile design preview showing daily focus statistics, a Kanban board with task priorities, and a running focus timer](docs/mobile/preview.png)

<p align="center"><em>Home, Kanban, and the focus timer in the mobile HTML prototype. Sample data shown.</em></p>

Orbito connects your task list to a focus timer. Start a task on your Kanban board and Orbito records the session against that task. If you stop for a meeting, pause the timer and pick up where you left off. At the end of the day, the session log shows how much time each task took.

## Your first focus session

Suppose you have 25 minutes to draft a launch email. Here's how to track it on mobile after signing in.

1. **Start your day.** Open **More → Start day** to enable focus timers.
2. **Create a workspace.** Under **Workspaces**, tap **Manage → New workspace** and name it *Product launch*.
3. **Plan the task.** Open *Product launch*, tap **+**, enter *Draft launch email*, and set **Planned minutes** to **25**. Tap **Create task**.
4. **Start focusing.** Tap the play button on the task. It moves to **In progress**. Tap the running timer to see time spent and time remaining.
5. **Handle interruptions.** Choose **Pause** to move the task to **On hold**. When you're ready, open **More → Focus timer** and tap **Resume**.
6. **Review the work.** Open **More → Session log** to see how much time you spent on the email across sessions. When you finish for the day, choose **More → End day** for your summary and any habit check-ins.

> **What happens if you step away?** A focus check-in gives you 30 seconds to choose **Keep working** or **Pause task**. If you don't respond, Orbito moves the task to **On hold**. If your phone suspends the app, an overdue check-in is handled when the app reconnects.

## Features

| What you want to do | Where to go | What you can do |
| --- | --- | --- |
| Choose what to work on | **Home** | Switch between daily and weekly totals, check upcoming deadlines, and open a task. |
| Organize a project | **Workspaces & Kanban** | Separate projects, search across workspaces, set priorities and deadlines, and reorder tasks within a column. |
| Plan around your schedule | **Calendar** | Switch between month, week, and day views. Schedule a task or move it to another time. |
| Track interrupted work | **Focus timer & Session log** | Run one timer at a time, pause and resume tasks, and compare recorded time with your daily goal. |
| Keep research and drafts together | **Notes** | Organize folders into topics and sections. Write, preview, import, and share Markdown. Search within a folder. |
| Spot patterns over time | **Profile & Reports** | Explore activity heatmaps, focus trends, completed tasks, streaks, and achievement badges. |
| Build a routine | **Preferences & daily review** | Set goals, choose a check-in interval, and track habits you want to build or reduce. |

## Choose a platform

| Platform | Best for | Getting started |
| --- | --- | --- |
| Web | Working in a browser with a shared API | [Start the web app](#run-the-web-app-locally) |
| Desktop | Keeping an always-on-top timer visible while working in another app, with tray controls and global shortcuts | [Run the desktop app](#run-the-desktop-app) |
| Android & iOS | Checking your plan, capturing notes, and tracking sessions from your phone | [Run the mobile app](#run-the-mobile-app) |

Web and mobile can share one Neon PostgreSQL database through the Go API and the Cloudflare Worker. [Import local data and switch web to Neon](docs/neon-cutover.md). The standalone desktop app starts its own local API and uses the PostgreSQL database you choose during setup.

### Explore the mobile design without an account

From the repository root, serve the [HTML prototype](mobile%20redesign/index.html) with Python 3.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory "mobile redesign"
```

Open the [screen gallery](http://127.0.0.1:8080/) to explore the layouts with sample data. The gallery runs independently of the API and doesn't save changes to your account.

## Local development

Start from a full checkout of the repository. Choose the instructions for your platform below.

### Run the web app locally

You need Node.js 24.15 or newer in the 24.x series, npm, Go 1.26 or newer, and access to a PostgreSQL database.

Create a database named `orbito` and add `Backend/.env` using your local PostgreSQL credentials. Generate two different random secrets for the JWT settings.

```dotenv
APP_NAME=Orbito
NODE_ENV=development
HOST=127.0.0.1
PORT=5000
DATABASE_URL=postgresql://postgres:change-me@localhost:5432/orbito?sslmode=disable
JWT_SECRET=replace-with-a-random-access-token-secret
JWT_REFRESH_SECRET=replace-with-a-different-random-refresh-token-secret
CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:5000
```

From the repository root, start the API in one terminal.

```sh
cd Backend
go run ./cmd/server
```

The API applies the embedded Goose migrations at startup by default. Check [API readiness](http://localhost:5000/health/ready) after it starts.

In another terminal at the repository root, start the frontend.

```sh
cd Frontend
npm install
npm run dev
```

Open [Orbito at localhost:3000](http://localhost:3000). Use `VITE_API_URL` in `Frontend/.env.local` if your API uses a different origin. Set it to the origin without `/api`, and add the frontend origin to `CLIENT_URL` or `CORS_ORIGINS` on the API.

#### Optional services

| Service | Configuration |
| --- | --- |
| Redis response cache | Set `REDIS_URL`. PostgreSQL remains the source of truth. |
| Google sign-in | Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL`. The local callback is `http://localhost:5000/api/auth/google/callback`. |
| Verification and password reset email | Set `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, and `EMAIL_FROM`. With the loopback development configuration above and SMTP unset, the API logs verification and reset links locally. |

### Run the desktop app

Install the web development prerequisites plus Rust and the Tauri platform dependencies. On Windows, that includes the MSVC build tools and WebView2.

```sh
cd Frontend
npm install
npm run desktop:dev
```

Tauri builds and starts the Go backend on loopback and serves the React bundle from the same origin. On first launch, enter and test your PostgreSQL connection in the app. The desktop shell stores the connection credentials in the OS credential store. Focus sessions are recorded in PostgreSQL and survive closing the app.

Use `npm run desktop:build` in `Frontend/` to package the app. The current desktop configuration uses **Notch Buddy** as its installer name. See the [desktop guide](DESKTOP.md) for packaging, shortcuts, storage, and release checks.

### Run the mobile app

Use Node.js 24 and npm 11. Start the [Go API](#run-the-web-app-locally) or use a hosted API. For local native builds, install Android Studio for Android or Xcode on macOS for iOS.

```sh
cd apps/mobile
npm ci
npm run check
```

Run **one** of these commands from `apps/mobile/`.

| Target | Command | Local API origin |
| --- | --- | --- |
| Android emulator | `npx expo run:android` | `http://10.0.2.2:5000` |
| iOS simulator | `npx expo run:ios` | `http://127.0.0.1:5000` |

For a physical phone, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env.local` to a reachable HTTPS origin without the `/api` suffix. Keep database credentials and signing secrets on the server. Google sign-in requires a native build because Expo Go lacks the Google Sign-In SDK.

See the [mobile guide](apps/mobile/README.md) for authentication and device setup, the [Cloudflare Worker guide](mobile-backend/README.md) for the hosted API, and the [release checklist](docs/mobile/release.md) for distribution.

## Repository layout

| Path | Contents |
| --- | --- |
| [Frontend/src](Frontend/src) | React and TypeScript application built with Vite and Tailwind CSS. Redux Toolkit and TanStack Query manage client and server state. |
| [Frontend/src-tauri](Frontend/src-tauri) | Rust and Tauri desktop shell, bundled splash, and native timer controls. |
| [apps/mobile](apps/mobile) | React Native app for Android and iOS, built with Expo Router. |
| [mobile-backend](mobile-backend) | Cloudflare Worker API with PostgreSQL connectivity through Hyperdrive. |
| [mobile redesign](mobile%20redesign) | Browser-based gallery of mobile design prototypes. |
| [Backend/cmd/server](Backend/cmd/server) | Go API and desktop sidecar entry point. |
| [Backend/internal/api](Backend/internal/api) | Chi routes for workspaces, notes, tasks, timers, analytics, and account management. |
| [Backend/internal/database/migrations](Backend/internal/database/migrations) | PostgreSQL schema migrations run by Goose. |

## Checks

| Directory | Commands |
| --- | --- |
| `Frontend/` | `npx vitest run`, `npm run lint`, `npm run build` |
| `Backend/` | `go test ./...` |
| `apps/mobile/` | `npm run check`, `npm test`, `npm run test:ui`, `npm run bundle` |

Backend integration tests apply migrations. Point `TEST_DATABASE_URL` at a disposable database. `TEST_REDIS_URL` is optional.

## Credits

The documentation table of contents uses Rail TOC by [Rare UI](https://rareui.com). See the [Rare UI license](Frontend/RARE-UI-LICENSE.txt).
