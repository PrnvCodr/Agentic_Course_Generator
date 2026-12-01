# Text-to-Learn

Text-to-Learn turns a topic or a collection of educational documents into a private course with lessons, quizzes, PDF export, Hinglish narration, and a tutor that cites its sources.

**Website** · [Open Text-to-Learn](https://text-to-learn-agentic.vercel.app/)

**Live demo** · [Vercel](https://text-to-learn-agentic.vercel.app/demo)
**Backend** · [Render health](https://text-to-learn-agentic-api.onrender.com/health)
**Source** · [GitHub](https://github.com/PrnvCodr/Agentic_Course_Generator)

The public rollout passed Auth0 sign-in, hybrid PDF indexing, grounded course generation, verified tutor streaming and persistent progress. See [implementation status](docs/IMPLEMENTATION_STATUS.md) for the full verification record.

## Try it

Open `/demo` to explore a built-in sample course. The demo runs in the browser, stores sample progress locally, and consumes zero AI credits. With Auth0 configured, sign in to create a document workspace, upload a PDF, generate its curriculum, and ask the course tutor a question.

## Frontend design

The Vite application uses a public landing route with a CSS-lit grid and an interactive topic prompt, a collapsible workspace shell, and lazy-loaded pages. Shared controls and layout styles live in `client/src/components/ui` and `client/src/styles`. The existing Auth0 configuration, Render API and local demo remain the data sources. The library API exposes existing lesson references so course cards and dashboard progress can use accurate totals.

![Redesigned landing page](docs/screenshots/landing-after.jpg)

<details>
<summary>Previous landing, mobile landing, dashboard, reader, and mobile tutor</summary>

![Previous landing page](docs/screenshots/landing-before.jpg)
![Refreshed mobile landing page](docs/screenshots/landing-mobile-after.jpg)
![Redesigned dashboard showing browser demo data](docs/screenshots/dashboard-after.jpg)
![Redesigned sample lesson reader](docs/screenshots/reader-after.jpg)
![Redesigned mobile tutor in demo mode](docs/screenshots/tutor-mobile-after.jpg)

</details>

### React Bits

| Area | Official JavaScript/CSS components |
| --- | --- |
| Landing navigation and hero | Pill Nav, Staggered Menu, Gradient Text, Rotating Text, Text Type, Border Glow |
| Features and onboarding | Magic Bento, Stepper, Logo Loop, Animated Content, Blur Text, Glare Hover, Magnet |
| Workspace and library | Spotlight Card, Fade Content, Count Up, Animated List |
| Generation and tutor | Star Border, Shiny Text, Decrypted Text, plus shared Border Glow and Animated List |

Twenty components are vendored with their [upstream license and attribution](client/src/components/react-bits/README.md). Decorative effects have reduced-motion and touch fallbacks. Responsive hero artwork, self-hosted Inter, lazy lesson highlighting, tutor Markdown, and PDF export keep optional resources off the main reading path.

See [frontend verification](docs/FRONTEND_REDESIGN.md) for browser checks and measured audit scores.

## Architecture

```mermaid
flowchart LR
    UI["React + Vite / Vercel"] -->|REST and authenticated SSE| API["Express / Render"]
    UI --> Auth0
    Auth0 -->|Access token| API
    API --> DB[("MongoDB Atlas")]
    API --> Redis[("Redis-compatible cache")]
    API --> Graph["LangGraph + LangChain tools"]
    Redis -->|Optional BullMQ| Worker["Single worker"]
    Worker --> DB
    Worker --> Graph
    Worker --> Vector[("Qdrant Cloud")]
    API --> Vector
    Graph --> LLM["AICredits"]
    MCP["Local MCP stdio"] -->|Same scoped read tools| DB
    MCP --> Vector
```

### Agent workflows

```mermaid
flowchart TD
    S["Supervisor selects intent and budget"] -->|Open-topic curriculum| E["Educator drafts typed output"]
    S -->|Next lesson| N["Educator reads progress and recommends"]
    S -->|Sourced curriculum, tutor, or quiz| R["Research retrieves and grades evidence"]
    R -->|One bounded rewrite by default| R
    R -->|Insufficient evidence| A["Abstain"]
    R -->|Sufficient evidence| E
    E --> V["Validator checks excerpts and claim support"]
    V -->|Bounded correction| E
    V -->|Unsupported after correction| A
    V -->|Verified| O["Save curriculum or stream answer with citations"]
```

Two LangGraph graphs share the routing and citation rules. Course generation persists job status and its output in MongoDB. Tutor requests complete within one connection and persist verified conversation turns. Interrupted paid course jobs require a fresh request. Any already-billed provider work counts toward the budget.

### Retrieval pipeline

```mermaid
flowchart LR
    P["Bounded PDF, TXT, Markdown"] --> T["Text extraction and page provenance"]
    T --> C["Recursive chunks"]
    C --> B["MongoDB corpus and BM25"]
    C --> L["Quantized local MiniLM"]
    L --> Q["Qdrant dense index"]
    B --> F["Reciprocal Rank Fusion"]
    Q --> F
    F --> RR["Term-overlap rerank and deduplication"]
    RR --> V["Evidence grading, retry, and verified excerpts"]
```

The API uses TypeScript for the new services, Mongoose for persistence, Zod for inputs and model outputs, and the OpenAI SDK through AICredits for text generation. The React design, Web Speech playback, quizzes and PDF exporter remain in the existing Vite application.

## Local development

Use Node.js 22.16+ and npm. Docker Compose 2.24+ is required for the optional container setup.

```sh
npm ci --prefix client
npm ci --prefix server --legacy-peer-deps
cp client/.env.example client/.env
cp server/.env.example server/.env
npm run dev --prefix server
# In a second terminal
npm run dev --prefix client
```

Open `http://localhost:5173/demo`. To exercise private workflows, create an Auth0 SPA and an RS256 custom API, set matching audience values in both .env files, and add MongoDB and AICredits settings. Keep the AICredits key in the backend only. The AICredits model catalog check is free.

```sh
npm run models --prefix server
docker compose up --build
npm run dev --prefix client
```

Compose starts the Express API, MongoDB, Qdrant, Redis and a dedicated BullMQ worker. The initial embedding load downloads a public 22 MB quantized model. Compose caches downloaded model files in a volume. Live generation requires an authenticated user and an AICredits key. The demo and deterministic tests work without provider credentials.

## Configuration

| Scope | Variables | Purpose |
| --- | --- | --- |
| Client | `VITE_API_URL` | HTTPS Render origin in production |
| Client | `VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID`, `VITE_AUTH0_AUDIENCE` | Auth0 SPA tenant, client ID and custom API identifier |
| Client | `VITE_AUTH0_CONNECTION` | Optional Auth0 database connection name for the SPA |
| Server | `PORT`, `CLIENT_URL`, `MONGO_URI` | Bind on `0.0.0.0`, explicit CORS origins and MongoDB connection |
| Server | `AUTH0_ISSUER_BASE_URL`, `AUTH0_AUDIENCE` | Auth0 HTTPS issuer and matching custom API identifier |
| Server | `AICREDITS_API_KEY`, `AICREDITS_BASE_URL`, `LLM_MODEL`, `FAST_LLM_MODEL` | AICredits gateway and verified model IDs |
| Server | `MAX_TOKENS_PER_RUN`, `MAX_AGENT_STEPS`, `AI_TIMEOUT_MS`, `AI_RETRIES` | Request budgets, timeouts and optional single provider retry |
| Server | `AI_DAILY_REQUESTS_PER_USER`, `AI_GLOBAL_DAILY_TOKENS`, `AI_USER_REQUESTS_PER_MINUTE`, `AI_CONCURRENT_CALLS` | Spending caps and per-user Redis throttling |
| Server | `MAX_DOCUMENTS_PER_USER`, `MAX_COURSES_PER_USER` | Storage limits across a user's courses. Uploaded files have a fixed 2 MiB limit |
| Server | `QDRANT_URL`, `QDRANT_API_KEY`, `EMBEDDING_MODE`, `EMBEDDING_CACHE_DIR` | Dense index and local quantized embeddings or lexical mode |
| Server | `EMBEDDING_LOCAL_ONLY`, `EMBEDDING_LOCAL_DIR` | Use a previously downloaded model directory |
| Server | `REDIS_URL`, `QUEUE_ENABLED`, `WORKER_IN_API` | Cache, rate limit, deduplication and optional worker |
| Server | `MAX_CORRECTIVE_RETRIEVALS`, `MAX_CONTENT_REVISIONS` | Bounded corrective passes |
| Server | `YOUTUBE_API_KEY` | Optional YouTube Data API quota. Unconfigured builds show search links |
| MCP | `MCP_COURSE_ID`, `MCP_AUTH0_ACCESS_TOKEN` | Course-bound stdio tools with a short-lived token |
| Evaluation | `ALLOW_LIVE_AI_EVAL`, `EVAL_REPORT_PATH` | Explicit paid evaluation opt-in and report location |

See the complete [server example](server/.env.example) and [client example](client/.env.example).

## API

Use `Authorization: Bearer <Auth0 API access token>` for private routes. Resource lookups enforce course and owner scope. Errors use `{ "error": "...", "code": "..." }` when a stable code applies. Send `X-Demo-Mode: 1` only to the demo-capable generation, translation, and tutor endpoints for sample content.

| Method | Endpoint | Request or response |
| --- | --- | --- |
| GET | `/health`, `/ready` | Process liveness and MongoDB readiness |
| POST | `/api/generate-course` | `{ topic, courseId? }` → outline and token usage |
| POST | `/api/generate-lesson` | `{ courseTitle, moduleTitle, lessonTitle, courseId?, lessonId? }` → renderable lesson |
| GET / POST | `/api/courses` | List or save a private course |
| GET / DELETE | `/api/courses/:id` | Read or delete a private course |
| POST | `/api/courses/workspaces` | `{ topic }` → private draft with a document library |
| GET / POST | `/api/courses/:courseId/documents` | List status or upload `multipart/form-data` field `file` |
| POST / DELETE | `/api/courses/:courseId/documents/:documentId` | Append `/reindex` for POST. DELETE removes the document and vectors |
| POST | `/api/courses/:courseId/generation` | `{ topic }` → `202` with an idempotent, version-scoped generation job |
| GET / DELETE | `/api/courses/:courseId/generation/:jobId` | Poll status, timeline and outline or cancel active work |
| PUT | `/api/courses/:id/curriculum` | `{ jobId }` → apply a verified outline to its draft |
| PUT | `/api/lessons/:id` | Save typed lesson blocks and objectives |
| POST | `/api/tutor` | `{ courseId, lessonId?, question }` → JSON or authenticated SSE |
| GET / PUT / DELETE | `/api/courses/:courseId/memory` | Read history, save preferences, or clear both |
| GET | `/api/courses/:courseId/next-lesson` | Recommend review or the first incomplete lesson |
| GET | `/api/progress` | Read the user's saved progress |
| GET / PUT | `/api/progress/:courseId` | Read or update completions, quiz summaries and last lesson |
| POST | `/api/tts` | `{ text }` → Hinglish text for browser speech synthesis |
| GET | `/api/youtube?query=...` | Video metadata or a search fallback |

Send `Accept: text/event-stream` to the tutor for `status`, `delta`, `result` and `error` events. Status events arrive during graph execution. Answer text arrives after citation validation. The final event includes the complete answer, source excerpts and usage. Abort the fetch to cancel a running request. Job mode reports generation progress through the polling endpoint.

### MCP

Start an MCP client's local stdio child process with the server directory as its working directory, command `node`, and arguments `["--import", "tsx", "mcp.ts"]`. In clients without a working-directory setting, use the absolute path to the Node binary and to the project's `server/node_modules/tsx/dist/loader.mjs` and `server/mcp.ts`. Pass `MONGO_URI`, `AUTH0_ISSUER_BASE_URL`, `AUTH0_AUDIENCE`, `MCP_AUTH0_ACCESS_TOKEN`, and `MCP_COURSE_ID` through the client's secret or environment configuration. Add Qdrant and embedding settings for hybrid search. Tokens are verified at startup and use. The MCP server shares the same ownership checks and read-only services for course information, document search, lesson context, progress and recommendations.

## Evaluation and tests

```sh
npm run lint --prefix client
npm run lint --prefix server
npm run build --prefix client
npm run build --prefix server
npm test --prefix server
npm run eval --prefix server
```

Set `TEST_MONGO_URI`, `TEST_REDIS_URL`, and `TEST_QDRANT_URL` to exercise real local services. GitHub Actions provisions all three and uses a mock model and local test JWT issuer. Set `TEST_EMBEDDING_LOCAL=1` to exercise the full embedding-and-Qdrant path with the test suite. Never point test MongoDB at production. The integration suite creates and drops a randomly named test database.

The [reproducible report](server/eval/report.json) uses six synthetic study documents and eight questions, including multi-document and unanswerable cases. MiniLM inference is real, BM25 and RRF use the application ranking logic, and the offline answer generator is deterministic. The direct baseline stands in for a non-retrieval model answer. Groundedness is a token-overlap proxy against verified relevant excerpts. Latencies are warm local measurements and exclude model network calls. The opt-in `npm run eval --prefix server -- --live` measures actual AICredits answers and tokens when `ALLOW_LIVE_AI_EVAL=1` is explicitly set.

| Offline mode | Recall@3 | Precision@3 | MRR | Citation correctness | Groundedness proxy | Mean latency | Paid tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Direct baseline | 0 | 0 | 0 | — | 0 | 0.055 ms | 0 |
| Dense | 1 | 0.333 | 0.889 | 0.500 | 0.679 | 0.916 ms | 0 |
| Hybrid | 1 | 0.333 | 1 | 0.500 | 0.679 | 0.926 ms | 0 |
| Corrective | 1 | 0.333 | 1 | 0.528 | 0.702 | 0.779 ms | 0 |

## Deployment and trade-offs

Follow the [new-rollout runbook](docs/DEPLOYMENT.md). It covers Vercel, Render, Atlas, Qdrant, Upstash and Auth0 account configuration and public smoke tests.

- MongoDB stores original bounded uploads, chunk text, progress and tutor memory. Qdrant stores vectors scoped by owner, course and active version. BM25 scans that scope in process. It is practical for the default eight-document limit and becomes expensive as the corpus grows.
- Tutor summaries come from prior questions and weak-concept signals come from quiz scores below 70%. They personalize recommendations without claiming measured mastery.
- Documents and tool outputs are treated as untrusted text. Tool selection is controlled by the graph, and document excerpts must match a retrieved source before the application publishes them. Factual support checks remain model-assisted and can miss mistakes.
- The Render Blueprint defaults to lexical mode and synchronous execution. The public deployment uses hybrid indexing with an automatic lexical fallback. Keep the worker disabled on the free in-memory cache. The database records are still durable in synchronous mode, while interrupted jobs require retry. On free hosting, a sleeping service delays first requests and may interrupt background work.
- AICredits usage is pre-reserved by UTC day. Each live request reserves its configured ceiling before model work, including requests that fail or hit a cache after reservation. This favors a predictable upper bound over maximum throughput.

See [implementation status](docs/IMPLEMENTATION_STATUS.md) for the latest measured checks and blockers.
