# Text-to-Learn — Frontend

React 19 + Vite single-page app for the AI course generator. It talks to the
Express backend in [`../server`](../server) for AI generation, course storage,
YouTube search, and Hinglish translation.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite dev server on http://localhost:5173 |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

## Setup

```bash
npm install
cp .env.example .env   # then edit as needed
npm run dev
```

## Environment variables (`client/.env`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | Yes | Backend base URL (local: `http://localhost:5000`) |
| `VITE_AUTH0_DOMAIN` | No | Auth0 tenant domain — omit to run in guest/demo mode |
| `VITE_AUTH0_CLIENT_ID` | No | Auth0 SPA client ID |

> If Auth0 is not configured, the app runs in **guest mode** — you are signed in
> automatically as a guest so you can use every feature locally without login.

## Structure

```
src/
├─ components/       Reusable UI + lesson content blocks/
├─ hooks/           useAuth (Auth0 wrapper with guest fallback)
├─ pages/           Landing, Home, Courses, Course, Lesson
└─ utils/api.js     Axios client + typed API helpers
```

