# Implementation status

The authorized GitHub history was recovered from `PrnvCodr/Agentic_Course_Generator` at `0bee82e`. The working folder arrived without Git metadata. The upstream prototype used a custom Gemini pipeline. Its replacement builds on the existing application and retains its history.

| Phase | Status |
| --- | --- |
| Baseline | Client production build and lint passed. Existing lockfile install reported dependency advisories. Snapshot and Git history scans for common key patterns returned no matches. |
| 1 | AICredits OpenAI-compatible provider, Zod schemas, Auth0 API token verification, scoped legacy routes, demo-only guest generation, daily MongoDB pre-reservations. |
| 2 | Bounded PDF/TXT/Markdown parsing, provenance, local MiniLM, Qdrant, BM25, RRF and document lifecycle. Parsing/ranking/scope smoke and frontend build passed. Managed integration and memory measurement pending. |
| 3 | Independent course and tutor LangGraph flows, conditional routing, bounded corrective retrieval and revisions, scoped tools and citation checks. Deterministic graph smoke, frontend lint and build passed. |
| 4 | Scoped Redis caches, Redis/in-process deduplication, scoped Mongo tutor memory and preferences, verified SSE, BullMQ jobs with bounded synchronous fallback. Job identity smoke and frontend build passed. |
| 5–6 | Pending. |

The public AICredits catalog listed both configured model IDs as active chat-completion models. No paid AI requests were made. Existing README deployment URLs predate this upgrade.
