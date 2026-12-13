# Orbito

Orbito is a productivity workspace for tasks, projects, notes, and focus sessions. Run it in a browser or as a desktop app with a floating timer, tray controls, and global shortcuts.

## Features

- **Tasks and projects** use workspace-specific Kanban boards with priorities, deadlines, and planned work in the calendar.
- **Focus sessions** connect the timer to a task and record time in session history.
- **Notes** organize Markdown and rich content into folders, topics, and subtopics.
- **Analytics** show focus trends, daily and weekly heatmaps, task completion, and milestones that unlock achievement badges.

## Run the web app locally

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

### Optional services

| Service | Configuration |
| --- | --- |
| Redis response cache | Set `REDIS_URL`. PostgreSQL remains the source of truth. |
| Google sign-in | Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL`. The local callback is `http://localhost:5000/api/auth/google/callback`. |
| Verification and password reset email | Set `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, and `EMAIL_FROM`. With the loopback development configuration above and SMTP unset, the API logs verification and reset links locally. |

## Run the desktop app

Install the web development prerequisites plus Rust and the Tauri platform dependencies. On Windows, that includes the MSVC build tools and WebView2.

```sh
cd Frontend
npm install
npm run desktop:dev
```

Tauri builds and starts the Go backend on loopback and serves the React bundle from the same origin. On first launch, enter and test your PostgreSQL connection in the app. The desktop shell stores the connection credentials in the OS credential store. Focus sessions are recorded in PostgreSQL and survive closing the app.

Use `npm run desktop:build` in `Frontend/` to package the app. The current desktop configuration uses **Notch Buddy** as its installer name. See the [desktop guide](DESKTOP.md) for packaging, shortcuts, storage, and release checks.

## Repository layout

| Path | Contents |
| --- | --- |
| [Frontend/src](Frontend/src) | React and TypeScript application built with Vite and Tailwind CSS. Redux Toolkit and TanStack Query manage client and server state. |
| [Frontend/src-tauri](Frontend/src-tauri) | Rust and Tauri desktop shell, bundled splash, and native timer controls. |
| [Backend/cmd/server](Backend/cmd/server) | Go API and desktop sidecar entry point. |
| [Backend/internal/api](Backend/internal/api) | Chi routes for workspaces, notes, tasks, timers, analytics, and account management. |
| [Backend/internal/database/migrations](Backend/internal/database/migrations) | PostgreSQL schema migrations run by Goose. |

## Checks

From `Frontend/`, run `npx vitest run` for frontend tests, `npm run lint` for linting, or `npm run build` for the web bundle. From `Backend/`, run `go test ./...`. Backend integration tests require `TEST_DATABASE_URL` pointing to a disposable database because the tests apply migrations. `TEST_REDIS_URL` is optional.

## Credits

The documentation table of contents uses Rail TOC by [Rare UI](https://rareui.com). See the [Rare UI license](Frontend/RARE-UI-LICENSE.txt).
