# Text-to-Learn: AI-Powered Course Generator

> Transform any topic into a structured, multi-module online course instantly using AI.

[![Frontend](https://img.shields.io/badge/Frontend-React%20+%20Vite-blue)](./client)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20+%20Express-green)](./server)
[![AI](https://img.shields.io/badge/AI-Google%20Gemini-orange)](https://ai.google.dev)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?logo=vercel)](https://course-generator-v2-iota.vercel.app/)

<img width="1676" height="699" alt="Screenshot 2026-03-21 175100" src="https://github.com/user-attachments/assets/1dfc08eb-b546-4453-9685-4af20cb0998a" />
<img width="298" height="899" alt="Screenshot 2026-03-22 201801" src="https://github.com/user-attachments/assets/67814728-33e6-48be-a2e6-3acf0fe40bca" />

## 🌐 Live Demo

**Frontend (Vercel):** [https://course-generator-v2-iota.vercel.app/](https://course-generator-v2-iota.vercel.app/)

---

## ✨ Features

- **AI Course Generation** — Generate 4-5 modules with 3-4 lessons each from any topic
- **Rich Lesson Content** — Headings, paragraphs, syntax-highlighted code, YouTube videos, MCQ quizzes
- **Interactive Quizzes** — Select answers, reveal correct option with explanation
- **PDF Download** — Export any lesson as a styled PDF
- **Hinglish TTS** — Listen to lessons in Hinglish via Web Speech API
- **Persistent Courses** — Save courses to MongoDB for later access
- **AI Tutor Chat** — Ask contextual questions about any lesson via a chat interface
- **Progress Tracking** — Track completion status across modules and lessons
- **Auth0 Integration** — Secure login/logout (optional)

---

## 🏗️ High-Level Design (HLD)

```mermaid
flowchart TD
    subgraph Client["🖥️ Client — React + Vite (Vercel)"]
        direction TB
        LP[LandingPage] --> HP[HomePage / PromptForm]
        HP -->|"topic input"| DP[DashboardPage]
        DP --> CP[CoursePage]
        CP --> LsP[LessonPage]
        LsP --> LR[LessonRenderer]
        LsP --> TC[TutorChat]
        LsP --> TTS[TTSPlayer]
        LsP --> PDF[LessonPDFExporter]
        CP --> SB[Sidebar]
        DP --> CoP[CoursesPage — saved list]
    end

    subgraph Auth["🔐 Auth0"]
        A0[OAuth 2.0 / JWT]
    end

    subgraph Server["⚙️ Server — Node.js + Express (Render)"]
        direction TB
        MW[Middlewares: CORS · Helmet · RateLimit · ErrorHandler]
        MW --> CR[courseRoutes]
        MW --> YR[youtubeRoutes]
        MW --> TR[ttsRoutes]
        MW --> PR[progressRoutes]
        MW --> TUR[tutorRoutes]

        CR --> CC[courseController]
        CC --> PS[promptService → Gemini API]
        CC --> DB[(MongoDB — Mongoose)]
        PR --> DB
        YR --> YT[YouTube Data API v3]
        TR --> PS
        TUR --> PS
    end

    subgraph External["☁️ External Services"]
        GEM[Google Gemini 2.5 Flash]
        YTA[YouTube Data API v3]
        MDB[(MongoDB Atlas)]
    end

    Client -- "HTTPS REST /api/*" --> Server
    Client -- "Auth tokens" --> Auth
    Auth -- "Token validation" --> Server
    PS --> GEM
    YR --> YTA
    DB --> MDB
```

### Architecture Overview

| Layer | Technology | Role |
|---|---|---|
| **Frontend** | React 18 + Vite | SPA — all UI, state, routing |
| **Backend** | Node.js + Express | REST API gateway & AI orchestration |
| **AI Engine** | Google Gemini 2.5 Flash | Course/lesson/TTS/tutor generation |
| **Database** | MongoDB Atlas + Mongoose | Persistent course & progress storage |
| **Auth** | Auth0 (OAuth 2.0 / JWT) | Secure user authentication |
| **Video** | YouTube Data API v3 | Contextual video embedding |
| **PDF** | jsPDF + html2canvas | Client-side lesson export |
| **TTS** | Web Speech API + Gemini | Hinglish text-to-speech |
| **Hosting FE** | Vercel | Frontend deployment & CDN |
| **Hosting BE** | Render | Backend deployment |

---

## 🗂️ Project Structure

```
project-root/
├── client/          # React + Vite frontend (deployed to Vercel)
│   ├── src/
│   │   ├── pages/          # LandingPage, HomePage, DashboardPage, CoursePage, LessonPage, CoursesPage
│   │   ├── components/     # Sidebar, TutorChat, TTSPlayer, LessonPDFExporter, PromptForm, …
│   │   ├── hooks/          # Custom React hooks
│   │   ├── context/        # React Context providers
│   │   └── utils/          # Utility helpers
│   └── vercel.json         # Vercel SPA routing config
└── server/          # Node.js + Express backend (deployed to Render)
    ├── server.js           # App entry point — CORS, rate-limit, routes
    ├── routes/             # courseRoutes, youtubeRoutes, ttsRoutes, progressRoutes, tutorRoutes
    ├── controllers/        # courseController, progressController
    ├── services/           # promptService (Gemini AI integration)
    ├── models/             # Course, Module, Lesson, Progress (Mongoose schemas)
    ├── middlewares/        # errorHandler
    ├── validators/         # Request validation
    └── render.yaml         # Render deployment config
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- MongoDB — optional (needed to save & list courses)
- Google Gemini API key — optional (falls back to built-in demo content)
- YouTube Data API key — optional
- Auth0 account — optional

> **Zero-config demo mode:** you can run the whole app without any keys. Without
> Auth0 you're signed in automatically as a guest, and without a Gemini key the
> app serves built-in sample courses and lessons so you can explore the full UI.
> Add real keys in the `.env` files to enable live AI generation, login, and
> course saving.

### Backend Setup

```bash
cd server
cp .env.example .env
# Edit .env with your credentials
npm install
npm run dev
# Runs on http://localhost:5000
```

### Frontend Setup

```bash
cd client
cp .env.example .env
# Edit .env with your credentials
npm install
npm run dev
# Runs on http://localhost:5173
```

---

## 🔧 Environment Variables

### Backend (`server/.env`)
| Variable | Description |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `GEMINI_API_KEY` | Google AI Studio API key |
| `YOUTUBE_API_KEY` | YouTube Data API v3 key |
| `AUTH0_ISSUER_BASE_URL` | Auth0 tenant URL |
| `AUTH0_CLIENT_ID` | Auth0 SPA client ID (used as the token audience) |
| `CLIENT_URL` | Allowed frontend origin(s) for CORS, comma-separated |

### Frontend (`client/.env`)
| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend URL (default: http://localhost:5000) |
| `VITE_AUTH0_DOMAIN` | Auth0 domain |
| `VITE_AUTH0_CLIENT_ID` | Auth0 client ID |

---

## 📁 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/generate-course` | Generate course outline from topic |
| POST | `/api/generate-lesson` | Generate full lesson content |
| GET | `/api/courses` | List all saved courses |
| POST | `/api/courses` | Save generated course |
| GET | `/api/courses/:id` | Get course with modules/lessons |
| DELETE | `/api/courses/:id` | Delete course |
| PUT | `/api/lessons/:id` | Update lesson content |
| GET | `/api/youtube?query=...` | YouTube video search proxy |
| POST | `/api/tts` | Translate & narrate text in Hinglish |
| POST | `/api/tutor` | AI tutor contextual Q&A |
| GET/POST | `/api/progress` | Track lesson/module progress |

---

## 🚢 Deployment

| Service | Platform | URL |
|---|---|---|
| **Frontend** | [Vercel](https://vercel.com) | [https://course-generator-v2-iota.vercel.app/](https://course-generator-v2-iota.vercel.app/) |
| **Backend** | [Render](https://render.com) | Connect `server/` directory with `render.yaml` |

---

## 🛡️ Security & Performance

- **Helmet.js** — HTTP security headers
- **Rate Limiting** — 30 AI requests/min per IP on AI-heavy endpoints
- **CORS** — Strict origin allowlist (supports multiple Vercel preview URLs)
- **Auth0 JWT** — Optional token-based authentication
