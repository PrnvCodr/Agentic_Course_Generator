# Text-to-Learn: AI-Powered Course Generator

> Transform any topic into a structured, multi-module online course instantly using AI.

[![Frontend](https://img.shields.io/badge/Frontend-React%20+%20Vite-blue)](./client)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20+%20Express-green)](./server)
[![AI](https://img.shields.io/badge/AI-Google%20Gemini-orange)](https://ai.google.dev)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-black?logo=vercel)](https://course-generator-v2-iota.vercel.app/)

<img width="1240" height="683" alt="Screenshot 2026-11-27 231601" src="https://github.com/user-attachments/assets/a4492f45-0c22-4439-90e0-c4eb5cac9c33" />

<img width="1676" height="699" alt="Screenshot 2026-03-21 175100" src="https://github.com/user-attachments/assets/1dfc08eb-b546-4453-9685-4af20cb0998a" />
<img width="298" height="899" alt="Screenshot 2026-03-22 201801" src="https://github.com/user-attachments/assets/67814728-33e6-48be-a2e6-3acf0fe40bca" />

## 🌐 Live Demo

**Frontend (Vercel):** [https://course-generator-v2-iota.vercel.app/](https://course-generator-v2-iota.vercel.app/)

---

## ✨ Features

- **AI Course Generation** — Generate 4-5 modules with 3-4 lessons each from any topic
- **Agentic RAG Pipeline** — Multi-agent orchestration with grounded retrieval-augmented generation
- **Rich Lesson Content** — Headings, paragraphs, syntax-highlighted code, YouTube videos, MCQ quizzes
- **Interactive Quizzes** — Select answers, reveal correct option with explanation
- **CriticAgent Validation** — Automated schema & quality validation with retry loops
- **PDF Download** — Export any lesson as a styled PDF
- **Hinglish TTS** — Listen to lessons in Hinglish via Web Speech API
- **Persistent Courses** — Save courses to MongoDB for later access
- **AI Tutor Chat** — RAG-grounded contextual Q&A with query rewriting
- **Progress Tracking** — Track completion status across modules and lessons
- **Auth0 Integration** — Secure login/logout (optional)
- **Zero-Config Demo Mode** — Works out of the box with built-in sample content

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
        CC --> ORCH[Orchestrator]

        subgraph Agents["🤖 Agentic Layer"]
            direction TB
            CURR[CurriculumAgent]
            LES[LessonAuthorAgent]
            TUT[TutorAgent]
            CRIT[CriticAgent]
            HING[HinglishAgent]
        end

        subgraph RAG["📚 RAG Engine"]
            direction TB
            EMB[Embedder — Gemini text-embedding-004]
            CHK[Chunker — Semantic splitter]
            VS[VectorStore — Atlas / In-Memory]
            RET[Retriever — Top-K + Filtering]
        end

        subgraph Tools["🔧 Tools"]
            YT_TOOL[YouTubeTool]
            DB_TOOL[dbContextTool]
        end

        ORCH --> Agents
        ORCH --> RAG
        ORCH --> Tools
        CC --> DB[(MongoDB — Mongoose)]
        PR --> DB
        YR --> YT_TOOL
        TR --> ORCH
        TUR --> ORCH
    end

    subgraph External["☁️ External Services"]
        GEM[Google Gemini 2.5 Flash]
        GEM_EMB[Gemini text-embedding-004]
        YTA[YouTube Data API v3]
        MDB[(MongoDB Atlas)]
    end

    Client -- "HTTPS REST /api/*" --> Server
    Client -- "Auth tokens" --> Auth
    Auth -- "Token validation" --> Server
    Agents --> GEM
    EMB --> GEM_EMB
    YT_TOOL --> YTA
    DB --> MDB
```

### Architecture Overview

| Layer | Technology | Role |
|---|---|---|
| **Frontend** | React 18 + Vite | SPA — all UI, state, routing |
| **Backend** | Node.js + Express | REST API gateway & agentic orchestration |
| **Orchestrator** | Custom DAG runner | Coordinates agents, RAG retrieval, tools |
| **Agents** | Gemini 2.5 Flash | Curriculum design, lesson authoring, tutoring, critique, translation |
| **RAG Engine** | Gemini text-embedding-004 | Embedding, chunking, vector search, scoped retrieval |
| **Vector Store** | MongoDB Atlas Vector Search / In-Memory | Dual-mode: Atlas when available, cosine-similarity fallback |
| **Database** | MongoDB Atlas + Mongoose | Persistent course & progress storage |
| **Auth** | Auth0 (OAuth 2.0 / JWT) | Secure user authentication |
| **Video** | YouTube Data API v3 | Contextual video embedding |
| **PDF** | jsPDF + html2canvas | Client-side lesson export |
| **TTS** | Web Speech API + HinglishAgent | Hinglish text-to-speech |
| **Hosting FE** | Vercel | Frontend deployment & CDN |
| **Hosting BE** | Render | Backend deployment |

### Agentic RAG Pipeline

```mermaid
flowchart LR
    subgraph CoursePipeline["Course Generation"]
        C1[RAG Retrieve] --> C2[CurriculumAgent]
        C2 --> C3[CriticAgent]
        C3 -->|"invalid (max 2 retries)"| C2
        C3 -->|"valid"| C4[Format & Respond]
    end

    subgraph LessonPipeline["Lesson Generation"]
        L1[RAG Retrieve Prior Lessons] --> L2[LessonAuthorAgent]
        L2 --> L3[CriticAgent]
        L3 -->|"invalid (max 2 retries)"| L2
        L3 -->|"valid"| L4[Respond]
        L4 --> L5[Async: Index into Vector Store]
    end

    subgraph TutorPipeline["Tutor Chat"]
        T1[Query Rewrite] --> T2[Hybrid RAG Retrieve]
        T2 --> T3[TutorAgent]
        T3 --> T4[Grounded Response]
    end
```

---

## 🗂️ Project Structure

```
project-root/
├── client/                  # React + Vite frontend (deployed to Vercel)
│   ├── src/
│   │   ├── pages/           # LandingPage, HomePage, DashboardPage, CoursePage, LessonPage, CoursesPage
│   │   ├── components/      # Sidebar, TutorChat, TTSPlayer, LessonPDFExporter, PromptForm, …
│   │   │   └── blocks/      # HeadingBlock, ParagraphBlock, CodeBlock, VideoBlock, MCQBlock
│   │   ├── hooks/           # Custom React hooks (useAuth, useProgress)
│   │   ├── context/         # React Context providers (Theme, Toast)
│   │   └── utils/           # API client, library, progressStore, motion
│   └── vercel.json          # Vercel SPA routing config
└── server/                  # Node.js + Express backend (deployed to Render)
    ├── server.js            # App entry point — CORS, rate-limit, routes
    ├── agents/              # 🤖 Agentic AI layer
    │   ├── baseAgent.js     #   Shared Gemini client, structured JSON output, retries, telemetry
    │   ├── curriculumAgent.js  #   Plans structured 4-5 module × 3-4 lesson outlines
    │   ├── lessonAuthorAgent.js  # Generates rich lesson content, code, MCQs, YouTube queries
    │   ├── tutorAgent.js    #   Grounded RAG Q&A tutor with course/lesson awareness
    │   ├── criticAgent.js   #   Validates schema, factual/quiz accuracy, grounding
    │   └── hinglishAgent.js #   Converts content into natural spoken Hinglish for TTS
    ├── orchestrator/        # 🎭 Central coordination
    │   ├── orchestrator.js  #   State machine / DAG runner coordinating agents & tools
    │   └── pipelines/
    │       ├── coursePipeline.js  #   RAG → CurriculumAgent → CriticAgent → format
    │       ├── lessonPipeline.js  #   RAG → LessonAuthorAgent → CriticAgent → Vector Index
    │       └── tutorPipeline.js   #   Query rewrite → Hybrid RAG → TutorAgent → Grounding
    ├── rag/                 # 📚 RAG engine
    │   ├── embedder.js      #   Gemini text-embedding-004 wrapper with batching & fallback
    │   ├── chunker.js       #   Semantic/recursive text chunker
    │   ├── vectorStore.js   #   MongoDB Atlas Vector Search + in-memory cosine fallback
    │   └── retriever.js     #   Top-K retrieval with metadata filtering
    ├── tools/               # 🔧 Agent-callable tools
    │   ├── youtubeTool.js   #   YouTube Data API v3 wrapper
    │   └── dbContextTool.js #   User progress & course hierarchy from MongoDB
    ├── routes/              # Express route handlers
    ├── controllers/         # Route controllers (thin — delegate to orchestrator)
    ├── services/            # promptService.js (retained for reference, superseded by agents)
    ├── models/              # Mongoose schemas: Course, Module, Lesson, Progress, KnowledgeChunk
    ├── middlewares/         # errorHandler, authMiddleware, validate
    ├── validators/          # Zod request validation schemas
    └── render.yaml          # Render deployment config
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- MongoDB — optional (needed to save & list courses; Atlas Vector Search enables full RAG)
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

### Enabling Full RAG

To enable the full Agentic RAG pipeline:
1. **Set `GEMINI_API_KEY`** in `server/.env` — powers all agents + embeddings
2. **Set `MONGO_URI`** to a MongoDB Atlas cluster — enables persistent vector storage
3. **(Optional) Create an Atlas Vector Search index** named `vector_index` on the `knowledgechunks` collection with the `embedding` field (768 dimensions, cosine similarity). Without this index, the system falls back to in-memory cosine similarity which works fine for development.

---

## 🔧 Environment Variables

### Backend (`server/.env`)
| Variable | Description |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `GEMINI_API_KEY` | Google AI Studio API key (powers all agents + RAG embeddings) |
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
| POST | `/api/generate-course` | Generate course outline from topic (Agentic RAG pipeline) |
| POST | `/api/generate-lesson` | Generate full lesson content (Agentic RAG pipeline) |
| GET | `/api/courses` | List all saved courses |
| POST | `/api/courses` | Save generated course + auto RAG indexing |
| GET | `/api/courses/:id` | Get course with modules/lessons |
| DELETE | `/api/courses/:id` | Delete course + de-index from RAG |
| PUT | `/api/lessons/:id` | Update lesson content + auto RAG indexing |
| GET | `/api/youtube?query=...` | YouTube video search proxy |
| POST | `/api/tts` | Translate & narrate text in Hinglish (HinglishAgent) |
| POST | `/api/tutor` | AI tutor contextual Q&A (RAG-grounded TutorPipeline) |
| GET/POST | `/api/progress` | Track lesson/module progress |

---

## 🤖 Agentic Architecture

### Agents
| Agent | Role |
|---|---|
| **CurriculumAgent** | Plans pedagogically ordered 4-5 module × 3-4 lesson outlines |
| **LessonAuthorAgent** | Generates rich content: headings, paragraphs, code, MCQs, video queries |
| **TutorAgent** | Grounded RAG Q&A with course/lesson awareness and citation |
| **CriticAgent** | Validates JSON schema, topic coverage, MCQ correctness (max 2 retry loops) |
| **HinglishAgent** | Converts educational English to natural spoken Hinglish for TTS |

### RAG Engine
| Component | Role |
|---|---|
| **Embedder** | Gemini text-embedding-004 with batching & pseudo-embedding fallback |
| **Chunker** | Semantic text splitting with overlap for courses, modules, and lessons |
| **VectorStore** | Dual-mode: MongoDB Atlas Vector Search or in-memory cosine similarity |
| **Retriever** | Top-K retrieval with metadata filtering (courseId, moduleId, lessonId) |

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
- **Zod Validation** — Strict request body validation on all AI endpoints
- **CriticAgent** — Automated output validation with retry loops
- **Structured Telemetry** — Per-request logging of pipeline, agents, RAG chunks, latency
