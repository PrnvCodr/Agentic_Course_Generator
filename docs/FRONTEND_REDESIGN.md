# Frontend redesign verification

The redesign covers the signed-out landing page, Auth0 entry, demo and course generator, dashboard, course library, course details, document workspace, lesson reader, and tutor. The production project retains the existing Vercel-to-Render configuration. The library endpoint now includes existing lesson IDs in module summaries to support accurate progress totals.

## Verification performed

- Client lint and Vite production build passed. Server lint, TypeScript checking, and build passed.
- The full backend suite passed all 14 tests against local MongoDB, Redis/BullMQ, Qdrant and MiniLM. The model transport used deterministic fixtures.
- Browser checks passed at widths of 1440, 820, and 390 pixels. They covered navigation, responsive overflow, sample generation and saving, library search, quiz feedback, saved progress after refresh, the tutor dialog, and copying a response. Desktop checked asynchronous syntax highlighting and verified the copied code text. Desktop PDF export produced a downloaded PDF.
- The browser exercise checked TTS play and stop through a speech API fixture. Voice availability and pronunciation depend on the browser and operating system.
- Automated axe scans reported zero WCAG 2.0 and 2.1 A/AA violations on the tested desktop landing, lesson, and dashboard views. A separate light-theme scan found zero violations on the tested landing, generator, dashboard, and library views. These are automated samples.
- [Screenshot comparison](../README.md#frontend-design) includes before and after landing views and the redesigned demo dashboard, reader, and mobile tutor.

## Production verification

The redesign commit `837bd1f` deployed automatically to the [existing Vercel project](https://text-to-learn-agentic.vercel.app/) and passed [GitHub Actions](https://github.com/PrnvCodr/Agentic_Course_Generator/actions/runs/46666954086). Render health and database readiness returned 200. Production CORS and guest authorization checks passed.

A production browser opened the redesigned landing page and demo, then signed in to Auth0 using a disposable account. It created a private workspace, uploaded a synthetic PDF, confirmed indexing and document search, and reloaded the workspace. The browser received status and answer data over the real tutor SSE endpoint for a deterministic next-lesson recommendation with zero reported tokens. The test workspace was removed afterward.

The paid generation preview and its error state were exercised with intercepted fixtures. This release verification used no additional paid model calls. The earlier live grounded generation and citation test remains in the [original production verification record](IMPLEMENTATION_STATUS.md).

## Lighthouse

Mobile Lighthouse 12.8.2 against the local production build in Brave reported 87 performance, 100 accessibility, 100 best practices, and 92 SEO. Simulated LCP was 3.5 seconds, CLS was 0, and total blocking time was 0 ms. The production build still reports one shared JavaScript chunk above Vite's default 500 kB minified threshold.

## API boundaries

Course difficulty and estimated duration have no dedicated fields in the existing API. A learner can include their desired level in the topic. The public topic builder shows the status of its HTTP request. The private document workflow shows the agent events returned by the job endpoint. Cancelling a browser request ends its wait, while server-side cancellation applies to queued jobs when the API has issued a job ID. The document panel displays the indexing information the backend reports. Tutor and course citation panels provide supporting excerpts for available sources.
