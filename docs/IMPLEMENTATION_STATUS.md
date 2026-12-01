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

| Component | Verification |
| --- | --- |
| GitHub | Six implementation commits pushed to `main` by fast-forward, preserving upstream history. [Source](https://github.com/PrnvCodr/Agentic_Course_Generator) |
| GitHub Actions | First hosted verification completed successfully for `d683d76`. [Run](https://github.com/PrnvCodr/Agentic_Course_Generator/actions/runs/46646280762) |
| Vercel Hobby | New Git-linked project. Signed-out `/` and `/demo` returned HTTP 200. A public mobile browser verified the bundled tutor and deep-link refresh with demo progress. [Website](https://text-to-learn-agentic.vercel.app/demo) |
| Render Free | New Singapore service follows `main`. Public `/health` returned 200. The public Vercel browser reached Render, the API allowed the exact Vercel origin, and an unauthenticated private API request returned 401. [Health](https://text-to-learn-agentic-api.onrender.com/health) |
| Atlas, Auth0, Qdrant Cloud and AICredits | Managed configuration and live authenticated verification are pending. No paid calls were made. |

Production starts in lexical mode based on the local memory measurement. The real local hybrid test uses Qdrant, MiniLM, BullMQ and MongoDB with fixture completions. Final public verification still requires a real Auth0 session, DB readiness, and explicit approval for the live AICredits smoke test.
