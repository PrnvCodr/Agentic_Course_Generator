# New public rollout

Deploy from `PrnvCodr/Agentic_Course_Generator` to newly created projects. Keep secrets in dashboard environment settings. No managed account, key purchase, paid plan, or paid smoke test is needed for local checks.

1. **MongoDB Atlas**. Create one Free cluster and a database-scoped user. Set `MONGO_URI` on Render. Allow the Render region's actual outbound ranges in the Atlas network allowlist.
2. **Qdrant Cloud**. Create one Free cluster. Copy its HTTPS cluster endpoint into `QDRANT_URL` and store its database key as `QDRANT_API_KEY`. Use the key only on the backend and optional trusted local MCP client.
3. **Redis**. The rollout can use a same-region Render Key Value Free cache or an Upstash Free database. Set `REDIS_URL` to the private Render connection URL or the Upstash TLS connection string using `rediss://`. Use Render Free Key Value only for caches and throttling. The BullMQ worker requires persistent Redis protocol connections and a no-eviction policy. Start with caching, rate limiting and deduplication, and verify worker compatibility and command usage before enabling it.
4. **Auth0**. Create a Single Page Application and an RS256 custom API. Use its identifier for `AUTH0_AUDIENCE` and `VITE_AUTH0_AUDIENCE`. If the tenant has multiple login connections, set `VITE_AUTH0_CONNECTION` to the dedicated connection name. Set the new HTTPS Vercel origin as the callback URL, logout URL, web origin and allowed origin for the SPA. Use a matching local origin for development.
5. **Render**. Create a free Web Service from the root [Blueprint](../render.yaml) and connect the repository. Add the secret settings, `CLIENT_URL`, and Auth0 issuer. The API starts with `npm start` on the assigned `PORT`. Use `/health` for the service health check and `/ready` to check the database after a cold start.
6. **Vercel**. Import the same repository as a new Hobby project. Set the root directory to `client`. Select Vite and Node 22. Set the three Auth0 values and `VITE_API_URL` to the new Render HTTPS origin. Production commit deploys use [client/vercel.json](../client/vercel.json) for routing. Use the final production origin when setting Render CORS and Auth0 redirect URLs. Redeploy after changing `VITE_*` variables.
7. **AICredits**. Store the AICredits key in Render, with a project-specific upstream spend cap if available. Run the free catalog check before switching models. The catalog listed `openai/gpt-4.1-mini` at \$0.40 input and \$1.60 output per million tokens, and `openai/gpt-4o-mini` at \$0.15 input and \$0.60 output per million at verification. Confirm live use explicitly before a smoke test.

## Free-tier compatibility

| Service | Published limits and rollout choice |
| --- | --- |
| Vercel Hobby | Use for this personal portfolio. The documented plan includes 100 GB of fast data transfer, 1 million CDN requests, and 100 deployments per day. The frontend is a static SPA and uses no Vercel Functions. [Vercel Hobby](https://vercel.com/docs/plans/hobby) |
| Render free Web Service | 512 MB RAM, 0.1 CPU, 750 workspace hours/month. Spins down after 15 idle minutes and can take around one minute to wake. A separate free background worker is unavailable. [Compute plans](https://render.com/docs/compute-plans) and [free service limits](https://render.com/docs/free) |
| Atlas Free | 0.5 GB including BSON and indexes, one free cluster per project. Keep uploads and histories bounded. [Atlas limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) |
| Qdrant Cloud Free | 1 GB RAM, 0.5 vCPU, 4 GB disk. Free clusters may suspend after one inactive week and may be deleted after four weeks. Keep the original documents in MongoDB for re-indexing. [Qdrant cluster limits](https://qdrant.tech/documentation/cloud/create-cluster/) |
| Upstash Redis Free | 250 MB data, 500,000 monthly commands, 10 GB monthly bandwidth. Use TLS Redis and leave the worker off initially. [Upstash pricing](https://upstash.com/pricing/redis) and [BullMQ Redis requirements](https://docs.bullmq.io/guide/connections) |
| Render Key Value Free | 25 MB RAM, 50 connections, one free instance per workspace. Its content is in memory and lost on restart. Keep BullMQ disabled on this plan. [Compute plans](https://render.com/docs/compute-plans) and [Free Key Value](https://render.com/docs/free#free-key-value) |
| Auth0 Free | Up to 25,000 active users per month under the published free B2C plan. Use the vendor tenant domain. [Auth0 pricing](https://auth0.com/pricing) |
| AICredits | Only paid API provider. The public catalog is free to query. [AICredits catalog](https://aicredits.in/models) |

On macOS, the final API build with tokenization, 20 MiniLM embeddings and one concurrent PDF parse peaked at 510,296,064 bytes (about 487 MiB RSS). This leaves little headroom at Render's 512 MB cap. Render's Linux CPU throttling, native allocation, PDF workers and simultaneous requests can shift that peak. Start with `EMBEDDING_MODE=lexical` for the free deployment, then measure `EMBEDDING_MODE=local` on its actual service before enabling dense indexing for external users. The new public service successfully indexed a small PDF with hybrid mode enabled. A typical hosted workload can still exceed that single test. Re-index documents to upgrade their index mode. Render may discard the downloadable model cache across restarts. MongoDB and Qdrant retain application state.

For BullMQ on Render, set both `QUEUE_ENABLED=1` and `WORKER_IN_API=1` only after validating the Redis protocol connection, no-eviction policy and free command budget. The worker runs one job at a time. Use the web service's sleep behavior as a design constraint. Redis can retain queued jobs while Render sleeps, but progress resumes only after the service wakes. Already-started paid jobs may stop during restarts and require an explicit retry. With queueing disabled, the request performs at most one background operation at a time in the API process. A restart interrupts that operation. The document's original bytes remain available for re-indexing.

## Public smoke checks

Set the two **new** public URLs as `SITE_URL` and `API_URL`, then run `node scripts/check-public.mjs`. This checks the frontend home, the demo deep link, API health and readiness, CORS and unauthenticated course isolation without spending credits.

After separate live-test authorization, sign in with two disposable test users. With the first user, create a draft, upload one small educational PDF, confirm its ready status and retrieval mode, generate a document-grounded curriculum, and apply it. Ask one tutor question, verify status, delta and final citation events against the PDF page, finish one lesson, and reload. Verify the second user sees 404 for the first user's course, documents, memory and progress. Use a restrictive test quota to confirm 429, and exercise a no-evidence request or simulated insufficient-credit error. Record the verified URLs, retrieval mode, status codes and test result in [implementation status](IMPLEMENTATION_STATUS.md).

## Pricing preview and embedded video

The `/pricing` page displays an example ₹299 Course Generator Pass and a checkout preview. It runs entirely in the frontend. Payments are disabled and the preview does not change course access.

Set `YOUTUBE_API_KEY` on the API to a key restricted to the YouTube Data API v3. This resolves generated lesson topics to embeddable videos. The sample lesson uses a fixed video and works without the key. [YouTube search API](https://developers.google.com/youtube/data/reference/rest/v3/search/list)
