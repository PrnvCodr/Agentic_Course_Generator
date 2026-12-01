# Implementation status

The authorized GitHub history was recovered from `PrnvCodr/Agentic_Course_Generator` at `0bee82e`. The working folder arrived without Git metadata. All application work builds on that history and replaces the earlier Gemini prototype.

| Phase | Completed |
| --- | --- |
| 1 | AICredits gateway, public catalog verification, typed outputs, protected AI routes, rate and usage caps, and explicit keyless demo |
| 2 | Bounded PDF, TXT and Markdown ingestion, page provenance, local MiniLM, scoped Qdrant vectors, BM25, RRF and document lifecycle |
| 3 | Separate LangGraph course and tutoring flows, bounded corrective retrieval and revision, and citation and claim validation |
| 4 | MongoDB tutor memory, Redis cache and deduplication, verified SSE, BullMQ jobs and single-operation synchronous fallback |
| 5 | Auth0-scoped MCP stdio, document workspaces, job status and cancellation, tutor citations, memory controls, and progress recommendations |
| 6 | Evaluation dataset and measured report, Vitest/Supertest, CI, Docker Compose, Vercel routing, Render Blueprint, screenshots and deployment runbook |

## Verified locally

- Client and server lint passed. Server type checking, application load and client Vite production build passed. Vite still warns about two chunks larger than 500 kB.
- **14 automated tests passed** with local MongoDB 8.0, Redis 7.4 and BullMQ, Qdrant 1.20.2, quantized MiniLM and a mock AICredits transport. Tests exercised signed JWTs, a separate user's access, PDF ingestion, hybrid retrieval, curriculum application, verified SSE excerpts, saved progress, daily quotas and redacted insufficient-credit errors.
- Brave checked the bundled demo at 1280 px and 390 px, including a lesson deep-link refresh and persistent completion state. The desktop downloaded a PDF, and the mobile run opened the sample tutor. Screenshots are in `docs/screenshots/`.
- The final local inference load with 20 embeddings, a concurrent PDF parse and token accounting peaked at 510,296,064 bytes RSS. Render initially uses lexical mode and no background worker. The full local hybrid configuration passed the integration suite.
- The public AICredits catalog listed both chosen defaults as active chat-completion models. The offline evaluation used no paid calls and produced `server/eval/report.json`.
- A common credential signature scan found no matches in the supplied source and original Git history. Compatible dependency updates and removal of unused packages cleared the npm advisories observed locally.
- Compose, Render, and GitHub Actions YAML parsed locally. This workstation has no Docker daemon. Local dependencies were exercised as native processes.

## Public rollout

| Component | Verified result |
| --- | --- |
| GitHub | Original history preserved, with implementation and release commits fast-forwarded onto `main`. [Source](https://github.com/PrnvCodr/Agentic_Course_Generator) |
| GitHub Actions | Hosted lint, type checking, tests, builds and Compose validation passed for the Auth0 release. [Run](https://github.com/PrnvCodr/Agentic_Course_Generator/actions/runs/46654573526) |
| Vercel Hobby | New Git-linked project. Public home and demo returned 200. A signed-out browser checked mobile layout, the sample tutor and a lesson deep-link refresh with saved demo progress. [Website](https://text-to-learn-agentic.vercel.app/) |
| Render Free | New Singapore service follows `main`. Public `/health` and database `/ready` returned 200. Browser-to-API CORS worked for the Vercel origin. An unauthenticated private call returned 401. [API health](https://text-to-learn-agentic-api.onrender.com/health) |
| Auth0 | A new SPA, RS256 API and dedicated login connection were configured. Two disposable users signed in through the production browser, and Render accepted their access tokens. |
| MongoDB Atlas | The new Singapore M0 cluster accepts the API through an app-scoped database account and the Render egress allowlist. Verified persisted course, tutor history and progress. |
| Qdrant Cloud | The configured cluster accepted its server-side key and served a hybrid index built from three MiniLM chunks in the production PDF test. |
| Redis | Newly provisioned Render Free Key Value in the same region. The deployed API logged a successful private Redis connection. |
| Spend and jobs | Paid AICredits tests used only the two explicitly authorized application requests. The public service uses synchronous execution with the optional BullMQ path verified locally. |

### Authorized paid smoke

| Production action | Outcome | Reported prompt tokens | Reported output tokens |
| --- | --- | ---: | ---: |
| Generate one course from a synthetic three-page FIFO queue PDF | Curriculum persisted with exact source excerpts | 966 | 525 |
| Ask one tutor question about FIFO ordering | SSE status, delta and final events received with verifiable citations | 651 | 63 |
| Total | Two application requests | 1,617 | 588 |

The second user received 404 for the first user's course, documents, tutor memory and progress. Completed-lesson state and tutor history were read back from MongoDB. No further paid calls were needed to verify frontend navigation or API safeguards. Production rejected invalid input with HTTP 400. The authenticated Redis rate-limit check accepted six requests and returned HTTP 429 with `ai_minute_limit` on the seventh. The recommendations were generated by the deterministic progress tool and consumed zero model tokens. The insufficient-credit path was exercised with a deterministic upstream 402 response in the integration suite.

Hybrid indexing is active in production and can fall back to BM25 if dense inference or Qdrant is unavailable. The small production hybrid test ran below the free-tier cap. Render reported a maximum of 396,476,400 bytes across 24 sampled points at 30-second resolution. It leaves capacity and cold-start performance as free-tier constraints under concurrent or larger workloads.
